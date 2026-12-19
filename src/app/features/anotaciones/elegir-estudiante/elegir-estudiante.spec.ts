import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, Subject } from 'rxjs';
import { vi } from 'vitest';
import {
  AsignacionDocente,
  Curso,
  CursoConNombre,
  Matricula,
  NivelEducativo,
  PeriodoAcademico,
} from '../../../core/academico/academico.models';
import { RolSesion } from '../../../core/auth/auth.models';
import { AuthService } from '../../../core/auth/sesion/auth.service';
import { NombrePersona } from '../../../core/personas/personas.models';
import { PersonasService } from '../../../core/personas/personas.service';
import { CorreccionEleccion, ElegirEstudiante } from './elegir-estudiante';

const URL = '/api/academico';

const PERIODO_2026: PeriodoAcademico = {
  id: 2,
  nombreAnio: '2026',
  fechaInicio: '2026-03-01',
  fechaTermino: '2026-12-20',
  estado: 'ABIERTO',
};
const PERIODO_2027: PeriodoAcademico = {
  id: 3,
  nombreAnio: '2027',
  fechaInicio: '2027-03-01',
  fechaTermino: '2027-12-20',
  estado: 'ABIERTO',
};
const NIVELES: NivelEducativo[] = [{ id: 1, nombre: '1° Medio' }];

function curso(id: number, paralelo: string, periodoAcademicoId = 2): Curso {
  return { id, nivelEducativoId: 1, periodoAcademicoId, paralelo, profesorJefePersonaRolId: 99 };
}

function matricula(estudianteId: number, cursoId = 10): Matricula {
  return {
    id: 1000 + estudianteId,
    estudianteId,
    cursoId,
    estado: 'ACTIVA',
    motivo: null,
    fechaInicioVigencia: '2026-03-01',
    fechaTerminoVigencia: null,
  };
}

function asignacion(cursoId: number): AsignacionDocente {
  return {
    id: cursoId,
    docentePersonaRolId: 7,
    asignaturaId: 1,
    cursoId,
    fechaInicioVigencia: '2026-03-01',
    fechaTerminoVigencia: null,
    estado: 'VIGENTE',
  };
}

function nombre(personaId: number): NombrePersona {
  return {
    personaId,
    nombres: 'Ana',
    apellidos: `Pérez ${personaId}`,
    nombreCompleto: `Ana Pérez ${personaId}`,
    nombreLista: `Pérez ${personaId}, Ana`,
  };
}

/** jsdom no tiene IntersectionObserver: este registra lo observado y deja mostrar filas a mano. */
class ObservadorFalso {
  static instancias: ObservadorFalso[] = [];
  elemento: Element | null = null;
  activo = true;

  constructor(private readonly callback: IntersectionObserverCallback) {
    ObservadorFalso.instancias.push(this);
  }

  observe(elemento: Element): void {
    this.elemento = elemento;
  }

  disconnect(): void {
    this.activo = false;
  }

  mostrar(): void {
    if (!this.activo || !this.elemento) return;
    const entrada = { isIntersecting: true, target: this.elemento } as IntersectionObserverEntry;
    this.callback([entrada], this as unknown as IntersectionObserver);
  }
}

@Component({
  imports: [ElegirEstudiante],
  template: `
    <app-elegir-estudiante
      [cursoId]="cursoId()"
      [estudianteId]="estudianteId()"
      (cambiarCurso)="cambios.push($event)"
      (elegir)="elegidos.push($event)"
      (corregir)="correcciones.push($event)"
      (cursoElegido)="cursos.push($event)"
    />
  `,
})
class Anfitrion {
  readonly cursoId = signal<number | null>(null);
  readonly estudianteId = signal<number | null>(null);
  readonly cambios: (number | null)[] = [];
  readonly elegidos: number[] = [];
  readonly correcciones: CorreccionEleccion[] = [];
  readonly cursos: (CursoConNombre | null)[] = [];
}

describe('ElegirEstudiante', () => {
  let http: HttpTestingController;
  let rolActivo: ReturnType<typeof signal<RolSesion | null>>;
  let respuestasNombre: Map<number, Subject<NombrePersona>>;
  let personas: { porEstudianteId: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    ObservadorFalso.instancias = [];
    vi.stubGlobal('IntersectionObserver', ObservadorFalso);

    rolActivo = signal<RolSesion | null>({ personaRolId: 5, rol: 'INSPECTOR' });
    respuestasNombre = new Map();
    personas = {
      porEstudianteId: vi.fn((id: number): Observable<NombrePersona> => {
        const respuesta = new Subject<NombrePersona>();
        respuestasNombre.set(id, respuesta);
        return respuesta;
      }),
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { rolActivo } },
        { provide: PersonasService, useValue: personas },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    http.verify();
  });

  /** Los recursos publican fuera del ciclo síncrono: se dejan correr las microtareas antes de mirar el DOM. */
  async function refrescar(fixture: ComponentFixture<Anfitrion>): Promise<void> {
    fixture.detectChanges();
    TestBed.tick();
    await new Promise((listo) => setTimeout(listo));
    fixture.detectChanges();
  }

  async function crear(cursoId: number | null = null, estudianteId: number | null = null) {
    const fixture = TestBed.createComponent(Anfitrion);
    fixture.componentInstance.cursoId.set(cursoId);
    fixture.componentInstance.estudianteId.set(estudianteId);
    await refrescar(fixture);
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, anfitrion: fixture.componentInstance };
  }

  function periodos(): TestRequest {
    return http.expectOne((r) => r.url === `${URL}/periodos-academicos`);
  }

  /** Responde periodos, cursos, niveles (y asignaciones si es DOCENTE). */
  async function responderOferta(
    fixture: ComponentFixture<Anfitrion>,
    opciones: { periodos?: PeriodoAcademico[]; cursos?: Curso[]; asignaciones?: AsignacionDocente[] } = {},
  ): Promise<void> {
    const lista = opciones.periodos ?? [PERIODO_2026];
    periodos().flush(lista);
    for (const p of lista) {
      http
        .expectOne((r) => r.url === `${URL}/cursos` && r.params.get('periodoAcademicoId') === String(p.id))
        .flush((opciones.cursos ?? [curso(10, 'A'), curso(11, 'B')]).filter((c) => c.periodoAcademicoId === p.id));
    }
    if (lista.length > 0) {
      http.expectOne(`${URL}/niveles-educativos`).flush(NIVELES);
      if (rolActivo()?.rol === 'DOCENTE') {
        http.expectOne((r) => r.url === `${URL}/asignaciones-docente`).flush(opciones.asignaciones ?? []);
      }
    }
    await refrescar(fixture);
  }

  function matriculas(): TestRequest {
    return http.expectOne((r) => r.url === `${URL}/matriculas`);
  }

  async function responderMatriculas(fixture: ComponentFixture<Anfitrion>, lista: Matricula[]): Promise<void> {
    matriculas().flush(lista);
    await refrescar(fixture);
  }

  const opciones = (el: HTMLElement, selector: string) =>
    Array.from(el.querySelectorAll<HTMLOptionElement>(`${selector} option`)).map((o) => o.textContent!.trim());

  /** Las filas en pantalla: dispara el observador de cada una. */
  async function mostrarFilas(fixture: ComponentFixture<Anfitrion>, indices: number[]): Promise<void> {
    const activos = ObservadorFalso.instancias.filter((o) => o.activo);
    for (const i of indices) activos[i]?.mostrar();
    await refrescar(fixture);
  }

  describe('cursos', () => {
    it('muestra el esqueleto mientras carga', async () => {
      const { fixture, el } = await crear();
      expect(el.querySelector('.cursos-cargando')!.textContent).toContain('Cargando cursos…');
      await responderOferta(fixture);
    });

    it('en error muestra "No pudimos cargar los cursos" y Reintentar vuelve a pedir', async () => {
      const { fixture, el } = await crear();
      periodos().flush(null, { status: 500, statusText: 'Error' });
      await refrescar(fixture);
      expect(el.querySelector('app-estado-error h2')!.textContent!.trim()).toBe('No pudimos cargar los cursos');

      el.querySelector<HTMLButtonElement>('.reintentar')!.click();
      await refrescar(fixture);
      await responderOferta(fixture);
      expect(el.querySelector('app-estado-error')).toBeNull();
      expect(el.querySelector('select.curso')).not.toBeNull();
    });

    it('sin periodo abierto muestra el vacío y no pide cursos', async () => {
      const { fixture, el } = await crear();
      await responderOferta(fixture, { periodos: [] });
      expect(el.querySelector('app-estado-vacio h2')!.textContent!.trim()).toBe('No hay un año escolar abierto');
    });

    it('DOCENTE sin asignaciones vigentes ve "No tienes cursos asignados este año"', async () => {
      rolActivo.set({ personaRolId: 7, rol: 'DOCENTE' });
      const { fixture, el } = await crear();
      await responderOferta(fixture, { asignaciones: [] });
      expect(el.querySelector('app-estado-vacio h2')!.textContent!.trim()).toBe('No tienes cursos asignados este año');
    });

    it('DOCENTE pide sus asignaciones y ve solo sus cursos', async () => {
      rolActivo.set({ personaRolId: 7, rol: 'DOCENTE' });
      const { fixture, el } = await crear();
      periodos().flush([PERIODO_2026]);
      http.expectOne((r) => r.url === `${URL}/cursos`).flush([curso(10, 'A'), curso(11, 'B')]);
      http.expectOne(`${URL}/niveles-educativos`).flush(NIVELES);
      const req = http.expectOne((r) => r.url === `${URL}/asignaciones-docente`);
      expect(req.request.params.get('docentePersonaRolId')).toBe('7');
      req.flush([asignacion(11)]);
      await refrescar(fixture);

      expect(opciones(el, 'select.curso')).toEqual(['Elige un curso', '1° Medio B']);
    });

    it('con un periodo no pregunta el año; el selector de curso tiene etiqueta', async () => {
      const { fixture, el } = await crear();
      await responderOferta(fixture);

      expect(el.querySelector('select.periodo')).toBeNull();
      const select = el.querySelector<HTMLSelectElement>('select.curso')!;
      expect(el.querySelector(`label[for="${select.id}"]`)!.textContent!.trim()).toBe('Curso');
      expect(opciones(el, 'select.curso')).toEqual(['Elige un curso', '1° Medio A', '1° Medio B']);
      expect(el.querySelector('.sin-curso')!.textContent).toContain('Elige un curso para ver sus estudiantes.');
    });

    it('con varios periodos muestra "Año escolar", elige el más reciente y filtra sus cursos', async () => {
      const { fixture, el } = await crear();
      await responderOferta(fixture, {
        periodos: [PERIODO_2026, PERIODO_2027],
        cursos: [curso(10, 'A', 2), curso(20, 'C', 3)],
      });

      const periodo = el.querySelector<HTMLSelectElement>('select.periodo')!;
      expect(el.querySelector(`label[for="${periodo.id}"]`)!.textContent!.trim()).toBe('Año escolar');
      expect(opciones(el, 'select.periodo')).toEqual(['2027', '2026']);
      expect(opciones(el, 'select.curso')).toEqual(['Elige un curso', '1° Medio C']);

      periodo.value = '2';
      periodo.dispatchEvent(new Event('change'));
      await refrescar(fixture);
      expect(opciones(el, 'select.curso')).toEqual(['Elige un curso', '1° Medio A']);
    });

    it('con un curso en la URL usa el año de ese curso', async () => {
      const { fixture, el } = await crear(10);
      await responderOferta(fixture, {
        periodos: [PERIODO_2026, PERIODO_2027],
        cursos: [curso(10, 'A', 2), curso(20, 'C', 3)],
      });
      expect(el.querySelector<HTMLSelectElement>('select.periodo')!.value).toBe('2');
      expect(el.querySelector<HTMLSelectElement>('select.curso')!.value).toBe('10');
      matriculas().flush([]);
    });

    it('elegir un curso emite su id; "Elige un curso" emite null', async () => {
      const { fixture, el, anfitrion } = await crear();
      await responderOferta(fixture);

      const select = el.querySelector<HTMLSelectElement>('select.curso')!;
      select.value = '11';
      select.dispatchEvent(new Event('change'));
      select.value = '';
      select.dispatchEvent(new Event('change'));
      expect(anfitrion.cambios).toEqual([11, null]);
    });

    it('un curso que el rol no puede elegir se corrige', async () => {
      const { fixture, anfitrion } = await crear(999, 30);
      await responderOferta(fixture);
      expect(anfitrion.correcciones).toContainEqual({ cursoId: null, estudianteId: null });
    });

    it('avisa el curso elegido con su nombre', async () => {
      const { fixture, anfitrion } = await crear(10);
      await responderOferta(fixture);
      expect(anfitrion.cursos.at(-1)).toEqual({ id: 10, nombre: '1° Medio A', periodoAcademicoId: 2 });
      matriculas().flush([]);
    });
  });

  describe('estudiantes', () => {
    it('pide las matrículas ACTIVA del curso y muestra el esqueleto mientras carga', async () => {
      const { fixture, el } = await crear(10);
      await responderOferta(fixture);

      const req = matriculas();
      expect(req.request.params.get('cursoId')).toBe('10');
      expect(req.request.params.get('estado')).toBe('ACTIVA');
      expect(el.querySelector('.estudiantes-cargando')!.textContent).toContain('Cargando estudiantes…');
      req.flush([]);
    });

    it('sin matrículas muestra el vacío', async () => {
      const { fixture, el } = await crear(10);
      await responderOferta(fixture);
      await responderMatriculas(fixture, []);
      expect(el.querySelector('app-estado-vacio h2')!.textContent!.trim()).toBe(
        'Este curso no tiene estudiantes con matrícula activa',
      );
    });

    it('en error muestra "No pudimos cargar los estudiantes" y Reintentar vuelve a pedir', async () => {
      const { fixture, el } = await crear(10);
      await responderOferta(fixture);
      matriculas().flush(null, { status: 500, statusText: 'Error' });
      await refrescar(fixture);
      expect(el.querySelector('app-estado-error h2')!.textContent!.trim()).toBe('No pudimos cargar los estudiantes');

      el.querySelector<HTMLButtonElement>('.reintentar')!.click();
      await refrescar(fixture);
      await responderMatriculas(fixture, [matricula(30)]);
      expect(el.querySelectorAll('button.estudiante')).toHaveLength(1);
    });

    it('lista en el orden de las matrículas, como botones dentro de un grupo con nombre', async () => {
      const { fixture, el } = await crear(10);
      await responderOferta(fixture);
      await responderMatriculas(fixture, [matricula(32), matricula(30), matricula(31)]);

      expect(el.querySelector('ul.estudiantes')!.getAttribute('aria-label')).toBe('Estudiantes de 1° Medio A');
      const ids = Array.from(el.querySelectorAll('button.estudiante')).map((b) => b.getAttribute('data-estudiante'));
      expect(ids).toEqual(['32', '30', '31']);
    });

    it('solo las filas en pantalla piden su nombre; las demás muestran el esqueleto', async () => {
      const { fixture, el } = await crear(10);
      await responderOferta(fixture);
      await responderMatriculas(fixture, [matricula(30), matricula(31), matricula(32)]);

      expect(personas.porEstudianteId).not.toHaveBeenCalled();
      expect(el.querySelectorAll('app-persona-nombre .esqueleto')).toHaveLength(3);

      await mostrarFilas(fixture, [0, 1]);
      expect(personas.porEstudianteId.mock.calls.map(([id]) => id)).toEqual([30, 31]);

      respuestasNombre.get(30)!.next(nombre(30));
      respuestasNombre.get(30)!.complete();
      await refrescar(fixture);
      expect(el.querySelector('[data-estudiante="30"] .nombre')!.textContent!.trim()).toBe('Ana Pérez 30');
      expect(el.querySelector('[data-estudiante="32"] .esqueleto')).not.toBeNull();
    });

    it('nunca hay más de 4 nombres en curso a la vez', async () => {
      const { fixture } = await crear(10);
      await responderOferta(fixture);
      await responderMatriculas(fixture, [30, 31, 32, 33, 34, 35].map((id) => matricula(id)));

      await mostrarFilas(fixture, [0, 1, 2, 3, 4, 5]);
      expect(personas.porEstudianteId).toHaveBeenCalledTimes(4);

      respuestasNombre.get(31)!.next(nombre(31));
      respuestasNombre.get(31)!.complete();
      await refrescar(fixture);
      expect(personas.porEstudianteId).toHaveBeenCalledTimes(5);
      expect(personas.porEstudianteId).toHaveBeenLastCalledWith(34);
    });

    it('al cambiar de curso se cancelan los nombres pendientes del anterior', async () => {
      const { fixture, anfitrion } = await crear(10);
      await responderOferta(fixture);
      await responderMatriculas(fixture, [30, 31, 32, 33, 34, 35].map((id) => matricula(id)));
      await mostrarFilas(fixture, [0, 1, 2, 3, 4, 5]);
      expect(personas.porEstudianteId).toHaveBeenCalledTimes(4);

      anfitrion.cursoId.set(11);
      await refrescar(fixture);
      await responderMatriculas(fixture, []);

      // Los 4 en curso terminan; los 2 que esperaban (34 y 35) ya no se piden.
      for (const id of [30, 31, 32, 33]) {
        respuestasNombre.get(id)!.next(nombre(id));
        respuestasNombre.get(id)!.complete();
      }
      await refrescar(fixture);
      expect(personas.porEstudianteId).toHaveBeenCalledTimes(4);
    });

    it('elegir un estudiante emite su estudianteId', async () => {
      const { fixture, el, anfitrion } = await crear(10);
      await responderOferta(fixture);
      await responderMatriculas(fixture, [matricula(30), matricula(31)]);

      el.querySelector<HTMLButtonElement>('[data-estudiante="31"]')!.click();
      expect(anfitrion.elegidos).toEqual([31]);
    });

    it('el elegido se marca con aria-current y el texto "Elegido"', async () => {
      const { fixture, el } = await crear(10, 31);
      await responderOferta(fixture);
      await responderMatriculas(fixture, [matricula(30), matricula(31)]);

      const elegido = el.querySelector('[data-estudiante="31"]')!;
      expect(elegido.getAttribute('aria-current')).toBe('true');
      expect(elegido.querySelector('.marca')!.textContent!.trim()).toBe('Elegido');
      expect(el.querySelector('[data-estudiante="30"]')!.hasAttribute('aria-current')).toBe(false);
      expect(el.querySelectorAll('.marca')).toHaveLength(1);
    });

    it('un estudiante sin matrícula ACTIVA en el curso se corrige y conserva el curso', async () => {
      const { fixture, anfitrion } = await crear(10, 99);
      await responderOferta(fixture);
      await responderMatriculas(fixture, [matricula(30)]);
      expect(anfitrion.correcciones).toContainEqual({ cursoId: 10, estudianteId: null });
    });

    it('un estudiante sin curso se corrige', async () => {
      const { fixture, anfitrion } = await crear(null, 30);
      await responderOferta(fixture);
      expect(anfitrion.correcciones).toContainEqual({ cursoId: null, estudianteId: null });
    });

    it('es navegable con teclado: selects y botones nativos, sin tabindex negativo', async () => {
      const { fixture, el } = await crear(10);
      await responderOferta(fixture);
      await responderMatriculas(fixture, [matricula(30), matricula(31)]);

      const botones = el.querySelectorAll<HTMLButtonElement>('button.estudiante');
      expect(botones).toHaveLength(2);
      botones.forEach((b) => {
        expect(b.type).toBe('button');
        expect(b.tabIndex).toBe(0);
      });
      expect(el.querySelectorAll('[tabindex="-1"]')).toHaveLength(0);
    });
  });
});
