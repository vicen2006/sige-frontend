import { provideLocationMocks } from '@angular/common/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject } from 'rxjs';
import { vi } from 'vitest';
import {
  AsignacionDocente,
  Asignatura,
  Curso,
  Matricula,
  NivelEducativo,
  PeriodoAcademico,
  SubperiodoAcademico,
} from '../../../core/academico/academico.models';
import { AuthService } from '../../../core/auth/sesion/auth.service';
import { Pantalla } from '../../../core/layout/pantalla';
import { salidaSinGuardarGuard } from '../../../core/navegacion/salida-sin-guardar.guard';
import { Calificacion, Evaluacion } from '../../../core/notas/notas.models';
import { ConfirmacionSalida } from '../../../shared/confirmar-salida/confirmar-salida';
import { CalificacionesEvaluacion } from './calificaciones-evaluacion';

@Component({ template: '<p>lista</p>' })
class ListaFalsa {}

const URL = '/api/academico';
const URL_EVALUACIONES = '/api/notas/evaluaciones';
const URL_CALIFICACIONES = '/api/notas/calificaciones';

const PERIODO: PeriodoAcademico = {
  id: 2,
  nombreAnio: '2026',
  fechaInicio: '2026-03-01',
  fechaTermino: '2026-12-20',
  estado: 'ABIERTO',
};
const NIVELES: NivelEducativo[] = [{ id: 1, nombre: '1° Medio' }];
const ASIGNATURAS: Asignatura[] = [{ id: 1, nombre: 'Matemática' }];
const CURSOS: Curso[] = [{ id: 10, nivelEducativoId: 1, periodoAcademicoId: 2, paralelo: 'A', profesorJefePersonaRolId: 99 }];

function asignacion(id: number): AsignacionDocente {
  return {
    id,
    docentePersonaRolId: 7,
    asignaturaId: 1,
    cursoId: 10,
    fechaInicioVigencia: '2026-03-01',
    fechaTerminoVigencia: null,
    estado: 'VIGENTE',
  };
}

const SUBPERIODOS: SubperiodoAcademico[] = [
  { id: 9, periodoAcademicoId: 2, nombre: '1er semestre', fechaInicio: '2026-03-03', fechaTermino: '2026-07-10', estado: 'ABIERTO' },
];

const EVALUACION: Evaluacion = {
  id: 21,
  asignacionDocenteId: 40,
  subperiodoAcademicoId: 9,
  nombre: 'Prueba 1',
  fecha: '2026-04-15',
  ponderacion: 30,
};

function matricula(id: number, estudianteId: number): Matricula {
  return {
    id,
    estudianteId,
    cursoId: 10,
    estado: 'ACTIVA',
    motivo: null,
    fechaInicioVigencia: '2026-03-01',
    fechaTerminoVigencia: null,
  };
}

const MATRICULAS = [matricula(1, 300), matricula(2, 301)];
const CALIFICACIONES: Calificacion[] = [{ id: 50, evaluacionId: 21, estudianteId: 300, resultado: 5.5 }];

const URL_ESTUDIANTES = '/api/estudiantes/estudiantes';
const URL_PERSONA_ROLES = '/api/identidad/persona-roles';
const URL_PERSONAS = '/api/identidad/personas';

/** Cada estudiante resuelve su nombre en 3 llamadas: estudiante → persona-rol → persona. */
function esDeNombre(r: { url: string }): boolean {
  return [URL_ESTUDIANTES, URL_PERSONA_ROLES, URL_PERSONAS].some((base) => r.url.startsWith(`${base}/`));
}

const esEscritorio = signal(true);

/** Normaliza el espacio duro de "30 %" y los saltos de línea del template. */
function texto(el: Element | null): string | null {
  return el ? el.textContent!.replace(/ /g, ' ').replace(/\s+/g, ' ').trim() : null;
}

describe('CalificacionesEvaluacion', () => {
  let http: HttpTestingController;
  let respuestaSalida: Subject<boolean>;
  let preguntar: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    respuestaSalida = new Subject<boolean>();
    preguntar = vi.fn(() => respuestaSalida);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: 'evaluaciones/:evaluacionId/calificaciones',
            component: CalificacionesEvaluacion,
            canDeactivate: [salidaSinGuardarGuard],
          },
          { path: 'evaluaciones', component: ListaFalsa },
        ]),
        provideLocationMocks(),
        provideHttpClient(),
        provideHttpClientTesting(),
        // `sesion` lo lee la caché de nombres para vaciarse al cerrar la sesión.
        { provide: AuthService, useValue: { personaRolActivo: signal<number | null>(7), sesion: signal({}) } },
        { provide: ConfirmacionSalida, useValue: { preguntar } },
        { provide: Pantalla, useValue: { esEscritorio: esEscritorio.asReadonly() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    esEscritorio.set(true);
  });

  afterEach(() => {
    // Las pruebas que no miran los nombres dejan sus cadenas sin responder.
    http.match(esDeNombre);
    http.verify();
    document.body.querySelectorAll('[data-prueba]').forEach((n) => n.remove());
  });

  async function asentar(harness: RouterTestingHarness): Promise<void> {
    for (let i = 0; i < 4; i++) {
      harness.detectChanges();
      TestBed.tick();
      await new Promise((listo) => setTimeout(listo));
    }
    harness.detectChanges();
  }

  async function abrir(url = '/evaluaciones/21/calificaciones?asignacion=40&subperiodo=9') {
    const router = TestBed.inject(Router);
    const navegar = vi.spyOn(router, 'navigate');
    const harness = await RouterTestingHarness.create(url);
    harness.detectChanges();
    return { harness, el: harness.fixture.nativeElement as HTMLElement, router, navegar };
  }

  function pedirEvaluacion(): TestRequest {
    return http.expectOne(`${URL_EVALUACIONES}/21`);
  }

  function responderOferta(asignaciones: AsignacionDocente[] = [asignacion(40)]): void {
    http.expectOne((r) => r.url === `${URL}/periodos-academicos`).flush([PERIODO]);
    http.expectOne((r) => r.url === `${URL}/cursos`).flush(CURSOS);
    http.expectOne(`${URL}/niveles-educativos`).flush(NIVELES);
    http.expectOne((r) => r.url === `${URL}/asignaciones-docente`).flush(asignaciones);
    http.expectOne(`${URL}/asignaturas`).flush(ASIGNATURAS);
  }

  interface OpcionesDetalle {
    subperiodos?: SubperiodoAcademico[];
    matriculas?: Matricula[];
    calificaciones?: Calificacion[];
  }

  /** Responde la segunda tanda: subperiodos del año, matrículas ACTIVA del curso y notas de la evaluación. */
  function responderDetalle(opciones: OpcionesDetalle = {}): void {
    http.expectOne(`${URL}/periodos-academicos/2/subperiodos`).flush(opciones.subperiodos ?? SUBPERIODOS);
    const matriculas = http.expectOne((r) => r.url === `${URL}/matriculas`);
    expect(matriculas.request.params.get('cursoId')).toBe('10');
    expect(matriculas.request.params.get('estado')).toBe('ACTIVA');
    matriculas.flush(opciones.matriculas ?? MATRICULAS);
    const calificaciones = http.expectOne((r) => r.url === URL_CALIFICACIONES);
    expect(calificaciones.request.params.get('evaluacionId')).toBe('21');
    calificaciones.flush(opciones.calificaciones ?? CALIFICACIONES);
  }

  async function abrirListo(url?: string, opciones: OpcionesDetalle = {}) {
    const abierto = await abrir(url);
    pedirEvaluacion().flush(EVALUACION);
    responderOferta();
    await asentar(abierto.harness);
    responderDetalle(opciones);
    await asentar(abierto.harness);
    return abierto;
  }

  const noEncontrada = (el: HTMLElement) => texto(el.querySelector('.no-encontrada h2'));

  describe('carga', () => {
    it('mientras carga muestra el esqueleto en el encabezado y en las filas', async () => {
      const { harness, el } = await abrir();
      expect(texto(el.querySelector('h1'))).toBe('Calificaciones');
      expect(el.querySelector('.encabezado-cargando')).not.toBeNull();
      expect(texto(el.querySelector('.filas-cargando'))).toContain('Cargando las notas…');

      pedirEvaluacion().flush(EVALUACION);
      responderOferta();
      await asentar(harness);
      responderDetalle();
      await asentar(harness);
      expect(el.querySelector('.filas-cargando')).toBeNull();
    });

    it('pide evaluación y oferta en paralelo, y luego subperiodos, matrículas y notas en paralelo', async () => {
      const { harness } = await abrir();
      // Las dos primeras salen juntas, sin esperar una a la otra.
      pedirEvaluacion();
      http.expectOne((r) => r.url === `${URL}/periodos-academicos`);
      http.expectNone((r) => r.url === URL_CALIFICACIONES);

      http.match(() => true).forEach((req) => req.cancelled || req.flush(null, { status: 500, statusText: 'Error' }));
      await asentar(harness);
    });

    it('muestra el nombre de la evaluación y la línea de detalle', async () => {
      const { el } = await abrirListo();
      expect(texto(el.querySelector('h1'))).toBe('Prueba 1');
      expect(texto(el.querySelector('.detalle'))).toBe('Matemática · 1° Medio A · 1er semestre · 15-04-2026 · 30 %');
    });

    it('"Volver a evaluaciones" lleva a la lista con la asignación y el subperiodo de la evaluación', async () => {
      const { harness, el, router } = await abrirListo();
      const volver = el.querySelector<HTMLAnchorElement>('a.volver')!;
      expect(texto(volver)).toBe('Volver a evaluaciones');
      expect(volver.getAttribute('href')).toBe('/evaluaciones?asignacion=40&subperiodo=9');

      volver.click();
      await asentar(harness);
      expect(router.url).toBe('/evaluaciones?asignacion=40&subperiodo=9');
    });
  });

  describe('URL', () => {
    it.each([
      ['sin query params', '/evaluaciones/21/calificaciones'],
      ['con otros valores', '/evaluaciones/21/calificaciones?asignacion=99&subperiodo=8'],
      ['mal formados', '/evaluaciones/21/calificaciones?asignacion=abc&subperiodo=9'],
    ])('%s se corrige con los de la evaluación y replaceUrl', async (_caso, url) => {
      const { harness, router, navegar } = await abrirListo(url);
      await asentar(harness);
      expect(router.url).toBe('/evaluaciones/21/calificaciones?asignacion=40&subperiodo=9');
      expect(navegar).toHaveBeenCalledWith(
        [],
        expect.objectContaining({ queryParams: { asignacion: '40', subperiodo: '9' }, replaceUrl: true }),
      );
    });

    it('con los valores correctos no navega ni vuelve a cargar', async () => {
      const { navegar } = await abrirListo();
      expect(navegar).not.toHaveBeenCalled();
      http.expectNone((r) => !esDeNombre(r));
    });
  });

  describe('no encontrada', () => {
    it('un id mal formado muestra "No encontramos esta evaluación" sin pedir nada', async () => {
      const { harness, el } = await abrir('/evaluaciones/abc/calificaciones');
      await asentar(harness);
      expect(noEncontrada(el)).toBe('No encontramos esta evaluación');
      http.expectNone(() => true);
    });

    it('un 404 de la evaluación', async () => {
      const { harness, el } = await abrir();
      pedirEvaluacion().flush(null, { status: 404, statusText: 'Not Found' });
      responderOferta();
      await asentar(harness);
      expect(noEncontrada(el)).toBe('No encontramos esta evaluación');
      http.expectNone((r) => r.url === URL_CALIFICACIONES);
    });

    it('una evaluación de una asignación que no se ofrece al docente', async () => {
      const { harness, el } = await abrir();
      pedirEvaluacion().flush(EVALUACION);
      responderOferta([asignacion(41)]);
      await asentar(harness);
      expect(noEncontrada(el)).toBe('No encontramos esta evaluación');
      http.expectNone((r) => r.url === URL_CALIFICACIONES);
    });

    it('un subperiodo que no es del año de la asignación', async () => {
      const { harness, el } = await abrir();
      pedirEvaluacion().flush(EVALUACION);
      responderOferta();
      await asentar(harness);
      responderDetalle({ subperiodos: [{ ...SUBPERIODOS[0], id: 77 }] });
      await asentar(harness);
      expect(noEncontrada(el)).toBe('No encontramos esta evaluación');
    });

    it('"Ir a evaluaciones" lleva a /evaluaciones', async () => {
      const { harness, el, router } = await abrir('/evaluaciones/abc/calificaciones');
      await asentar(harness);
      const ir = el.querySelector<HTMLAnchorElement>('a.ir-evaluaciones')!;
      expect(texto(ir)).toBe('Ir a evaluaciones');
      ir.click();
      await asentar(harness);
      expect(router.url).toBe('/evaluaciones');
    });
  });

  describe('errores', () => {
    it('muestra "No pudimos cargar las calificaciones" y Reintentar repite toda la carga', async () => {
      const { harness, el } = await abrir();
      // El primer error cancela las demás peticiones de la tanda.
      pedirEvaluacion().flush(null, { status: 500, statusText: 'Error' });
      http.match(() => true);
      await asentar(harness);
      expect(texto(el.querySelector('app-estado-error h2'))).toBe('No pudimos cargar las calificaciones');

      el.querySelector<HTMLButtonElement>('.reintentar')!.click();
      await asentar(harness);
      pedirEvaluacion().flush(EVALUACION);
      responderOferta();
      await asentar(harness);
      responderDetalle();
      await asentar(harness);
      expect(el.querySelector('app-estado-error')).toBeNull();
      expect(texto(el.querySelector('h1'))).toBe('Prueba 1');
    });

    it('sin conexión también se puede reintentar', async () => {
      const { harness, el } = await abrir();
      pedirEvaluacion().error(new ProgressEvent('error'), { status: 0 });
      http.match(() => true);
      await asentar(harness);
      expect(texto(el.querySelector('app-estado-error h2'))).toBe('No pudimos cargar las calificaciones');
      expect(el.querySelector('.reintentar')).not.toBeNull();
    });

    it('un 403 muestra el mensaje de permiso, sin Reintentar', async () => {
      const { harness, el } = await abrir();
      pedirEvaluacion().flush(EVALUACION);
      responderOferta();
      await asentar(harness);
      http.expectOne(`${URL}/periodos-academicos/2/subperiodos`).flush(SUBPERIODOS);
      http.expectOne((r) => r.url === `${URL}/matriculas`).flush(MATRICULAS);
      http.expectOne((r) => r.url === URL_CALIFICACIONES).flush(null, { status: 403, statusText: 'Forbidden' });
      await asentar(harness);

      expect(texto(el.querySelector('app-estado-error .mensaje'))).toBe('No tienes permiso para hacer esto.');
      expect(el.querySelector('.reintentar')).toBeNull();
    });
  });

  /** Ids de persona-rol y persona derivados del estudiante, para seguir la cadena en las pruebas. */
  function responderNombre(estudianteId: number, nombres = `Nombre${estudianteId}`, apellidos = 'Pérez'): void {
    http.expectOne(`${URL_ESTUDIANTES}/${estudianteId}`).flush({ id: estudianteId, personaRolId: estudianteId + 1000 });
    http.expectOne(`${URL_PERSONA_ROLES}/${estudianteId + 1000}`).flush({
      id: estudianteId + 1000,
      personaId: estudianteId + 2000,
      nombreRol: 'ESTUDIANTE',
      estado: 'ACTIVO',
      fechaInicio: '2026-03-01',
      fechaTermino: '2026-12-20',
    });
    http.expectOne(`${URL_PERSONAS}/${estudianteId + 2000}`).flush({
      id: estudianteId + 2000,
      nombres,
      apellidos,
      usuario: `e${estudianteId}`,
    });
  }

  /** Cadenas en curso: cada una tiene exactamente una petición pendiente. */
  const cadenasEnCurso = () => http.match(esDeNombre);

  const filas = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLElement>('tbody tr.fila'));
  const campo = (el: HTMLElement, estudianteId: number) => el.querySelector<HTMLInputElement>(`#nota-${estudianteId}`);

  describe('lista de estudiantes', () => {
    it('muestra a los estudiantes en el orden de las matrículas, con avatar, nombre y su nota', async () => {
      const { harness, el } = await abrirListo(undefined, {
        matriculas: [matricula(1, 301), matricula(2, 300)],
      });
      responderNombre(301, 'Bruno', 'Soto');
      responderNombre(300, 'Ana', 'Pérez');
      await asentar(harness);

      const tabla = el.querySelector('table')!;
      expect(texto(tabla.querySelector('caption'))).toBe('Notas de Prueba 1, Matemática · 1° Medio A');
      expect(Array.from(tabla.querySelectorAll('th')).map((th) => texto(th))).toEqual(['Estudiante', 'Nota', 'Estado']);
      expect(filas(el).map((f) => f.getAttribute('data-estudiante'))).toEqual(['301', '300']);
      expect(texto(filas(el)[0].querySelector('.nombre'))).toBe('Bruno Soto');
      expect(filas(el)[0].querySelector('app-avatar')).not.toBeNull();
      expect(campo(el, 301)!.value).toBe('');
      expect(campo(el, 300)!.value).toBe('5,5');
    });

    it('muestra el progreso en texto neutro', async () => {
      const { el } = await abrirListo();
      const progreso = el.querySelector('.progreso')!;
      expect(texto(progreso)).toBe('1 de 2 estudiantes con nota');
      expect(progreso.outerHTML).not.toContain('rojo');
    });

    it('pide los nombres de todos, nunca más de 4 cadenas a la vez y en orden de matrícula', async () => {
      const ids = [300, 301, 302, 303, 304, 305];
      const { harness } = await abrirListo(undefined, {
        matriculas: ids.map((id, i) => matricula(i + 1, id)),
        calificaciones: [],
      });

      // `match` saca del controlador lo que devuelve: aquí se lleva la cuenta de las que siguen abiertas.
      let abiertas = cadenasEnCurso();
      const responder = (url: string, cuerpo: object) => {
        const req = abiertas.find((r) => r.request.url === url)!;
        abiertas = abiertas.filter((r) => r !== req);
        req.flush(cuerpo);
        abiertas.push(...cadenasEnCurso());
      };
      const urls = () => abiertas.map((r) => r.request.url);

      expect(urls()).toEqual([300, 301, 302, 303].map((id) => `${URL_ESTUDIANTES}/${id}`));

      // Avanzar dentro de una cadena no deja entrar a otra: sigue habiendo 4 en curso.
      responder(`${URL_ESTUDIANTES}/300`, { id: 300, personaRolId: 1300 });
      expect(abiertas).toHaveLength(4);
      expect(urls()).toContain(`${URL_PERSONA_ROLES}/1300`);
      expect(urls()).not.toContain(`${URL_ESTUDIANTES}/304`);

      responder(`${URL_PERSONA_ROLES}/1300`, {
        id: 1300,
        personaId: 2300,
        nombreRol: 'ESTUDIANTE',
        estado: 'ACTIVO',
        fechaInicio: '2026-03-01',
        fechaTermino: '2026-12-20',
      });
      expect(abiertas).toHaveLength(4);

      // Terminar la cadena completa deja entrar a la siguiente, en orden de matrícula.
      responder(`${URL_PERSONAS}/2300`, { id: 2300, nombres: 'Ana', apellidos: 'Pérez', usuario: 'ana' });
      await asentar(harness);
      abiertas.push(...cadenasEnCurso());
      expect(abiertas).toHaveLength(4);
      expect(urls()).toContain(`${URL_ESTUDIANTES}/304`);
      expect(urls()).not.toContain(`${URL_ESTUDIANTES}/305`);
    });

    it('el campo está deshabilitado con el esqueleto hasta tener el nombre, y se etiqueta con él', async () => {
      const { harness, el } = await abrirListo();
      expect(filas(el)[0].querySelector('app-persona-nombre .esqueleto')).not.toBeNull();
      expect(campo(el, 300)!.disabled).toBe(true);

      responderNombre(300, 'Ana', 'Pérez');
      await asentar(harness);
      const nota = campo(el, 300)!;
      expect(nota.disabled).toBe(false);
      expect(nota.type).toBe('text');
      expect(nota.getAttribute('inputmode')).toBe('decimal');
      const etiqueta = nota
        .getAttribute('aria-labelledby')!
        .split(' ')
        .map((id) => texto(el.querySelector(`#${id}`)))
        .join(' ');
      expect(etiqueta).toBe('Nota de Ana Pérez');
      expect(campo(el, 301)!.disabled).toBe(true);
    });

    it('si un nombre falla muestra "No pudimos cargar el nombre" y Reintentar pide solo esa fila', async () => {
      const { harness, el } = await abrirListo();
      http.expectOne(`${URL_ESTUDIANTES}/300`).flush(null, { status: 500, statusText: 'Error' });
      responderNombre(301);
      await asentar(harness);

      const fila = filas(el)[0];
      expect(texto(fila.querySelector('.falla-nombre'))).toBe('No pudimos cargar el nombre Reintentar');
      // La nota guardada se sigue viendo, pero el campo sigue deshabilitado.
      expect(campo(el, 300)!.value).toBe('5,5');
      expect(campo(el, 300)!.disabled).toBe(true);

      fila.querySelector<HTMLButtonElement>('.reintentar-nombre')!.click();
      await asentar(harness);
      expect(cadenasEnCurso().map((r) => r.request.url)).toEqual([`${URL_ESTUDIANTES}/300`]);
    });

    it('volver a la misma evaluación no repite peticiones de nombre', async () => {
      const { harness, el } = await abrirListo();
      responderNombre(300);
      responderNombre(301);
      await asentar(harness);

      await harness.navigateByUrl('/evaluaciones');
      await harness.navigateByUrl('/evaluaciones/21/calificaciones?asignacion=40&subperiodo=9');
      pedirEvaluacion().flush(EVALUACION);
      responderOferta();
      await asentar(harness);
      responderDetalle();
      await asentar(harness);

      http.expectNone(esDeNombre);
      expect(texto(filas(el)[1].querySelector('.nombre'))).toBe('Nombre301 Pérez');
    });

    it('al salir de la pantalla se cancelan los nombres en cola', async () => {
      const ids = [300, 301, 302, 303, 304, 305];
      const { harness } = await abrirListo(undefined, { matriculas: ids.map((id, i) => matricula(i + 1, id)) });
      const enCurso = cadenasEnCurso();
      expect(enCurso).toHaveLength(4);

      await harness.navigateByUrl('/evaluaciones');
      await asentar(harness);
      for (const req of enCurso) if (!req.cancelled) req.flush({ id: 1, personaRolId: 1 });
      http.match(esDeNombre);
      await asentar(harness);
      http.expectNone(`${URL_ESTUDIANTES}/304`);
      http.expectNone(`${URL_ESTUDIANTES}/305`);
    });

    it('vacío: "Este curso no tiene estudiantes con matrícula activa", sin progreso', async () => {
      const { el } = await abrirListo(undefined, { matriculas: [], calificaciones: [] });
      expect(texto(el.querySelector('.vacio h2'))).toBe('Este curso no tiene estudiantes con matrícula activa');
      expect(el.querySelector('table')).toBeNull();
      expect(el.querySelector('.progreso')).toBeNull();
    });

    it('las notas de estudiantes sin matrícula activa van aparte, solo lectura, también sin matrículas', async () => {
      const { harness, el } = await abrirListo(undefined, {
        matriculas: [],
        calificaciones: [{ id: 51, evaluacionId: 21, estudianteId: 999, resultado: 4 }],
      });
      responderNombre(999, 'Carla', 'Ríos');
      await asentar(harness);

      expect(el.querySelector('.vacio')).not.toBeNull();
      const seccion = el.querySelector('.sin-matricula')!;
      expect(texto(seccion.querySelector('h2'))).toBe('Estudiantes sin matrícula activa con nota');
      const item = seccion.querySelector('.nota-sin-matricula')!;
      expect(texto(item.querySelector('.nombre'))).toBe('Carla Ríos');
      expect(texto(item.querySelector('.nota-texto'))).toBe('4,0');
      expect(seccion.querySelector('input')).toBeNull();
    });

    it('subperiodo CERRADO: aviso con candado, notas como texto, sin campos ni Guardar', async () => {
      const { el } = await abrirListo(undefined, { subperiodos: [{ ...SUBPERIODOS[0], estado: 'CERRADO' }] });

      const aviso = el.querySelector('.cerrado')!;
      expect(texto(aviso)).toBe('Este subperiodo está cerrado. Puedes revisar las notas, pero no modificarlas.');
      expect(aviso.querySelector('.icono-candado')!.getAttribute('aria-hidden')).toBe('true');
      expect(el.querySelectorAll('input')).toHaveLength(0);
      expect(filas(el).map((f) => texto(f.querySelector('.nota-texto')))).toEqual(['5,5', 'Sin nota']);
      expect(Array.from(el.querySelectorAll('button')).some((b) => texto(b)?.startsWith('Guardar'))).toBe(false);
    });

    it('subperiodo ABIERTO: sin aviso de cerrado', async () => {
      const { el } = await abrirListo();
      expect(el.querySelector('.cerrado')).toBeNull();
    });

    it('móvil: una fila por estudiante con nombre, campo de al menos 44 px y estado, sin tabla', async () => {
      esEscritorio.set(false);
      const { harness, el } = await abrirListo();
      responderNombre(300, 'Ana', 'Pérez');
      await asentar(harness);

      expect(el.querySelector('table')).toBeNull();
      const lista = el.querySelector('ul.filas-movil')!;
      expect(lista.getAttribute('aria-label')).toBe('Notas de Prueba 1, Matemática · 1° Medio A');
      const items = lista.querySelectorAll('li.fila');
      expect(items).toHaveLength(2);
      expect(texto(items[0].querySelector('.nombre'))).toBe('Ana Pérez');
      expect(items[0].querySelector('input.nota')!.className).toContain('min-h-11');
      expect(items[0].querySelector('.estado')).not.toBeNull();
    });
  });

  describe('edición', () => {
    const IDS = [300, 301, 302];

    /** Con tres estudiantes (300 tiene 5,5; 301 y 302 sin nota), todos con nombre. En el documento, para el foco. */
    async function abrirEditable(opciones: OpcionesDetalle = {}) {
      const abierto = await abrirListo(undefined, {
        matriculas: IDS.map((id, i) => matricula(i + 1, id)),
        ...opciones,
      });
      for (const id of IDS) responderNombre(id);
      await asentar(abierto.harness);
      abierto.el.setAttribute('data-prueba', '');
      document.body.appendChild(abierto.el);
      return abierto;
    }

    function escribir(harness: RouterTestingHarness, input: HTMLInputElement, valor: string): void {
      input.focus();
      input.value = valor;
      input.dispatchEvent(new Event('input'));
      harness.detectChanges();
    }

    function salir(harness: RouterTestingHarness, input: HTMLInputElement): void {
      input.dispatchEvent(new Event('blur'));
      harness.detectChanges();
    }

    function tecla(harness: RouterTestingHarness, input: HTMLInputElement, key: string, shiftKey = false): KeyboardEvent {
      const evento = new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true });
      input.dispatchEvent(evento);
      harness.detectChanges();
      return evento;
    }

    const estado = (el: HTMLElement, id: number) => texto(el.querySelector(`tr[data-estudiante="${id}"] td.estado`));
    const contador = (el: HTMLElement) => texto(el.querySelector('.acciones .contador'));

    it.each([
      ['5,5', '5,5'],
      ['5.5', '5,5'],
      [' 6 ', '6,0'],
    ])('"%s" se acepta y al salir queda "%s", "Sin guardar"', async (escrito, normalizado) => {
      const { harness, el } = await abrirEditable();
      const nota = campo(el, 301)!;
      escribir(harness, nota, escrito);
      salir(harness, nota);

      expect(nota.value).toBe(normalizado);
      expect(estado(el, 301)).toBe('Sin guardar');
      expect(nota.getAttribute('aria-invalid')).toBeNull();
      expect(contador(el)).toBe('1 cambio sin guardar');
    });

    it('"5" sobre un 5,0 guardado no cuenta como cambio', async () => {
      const { harness, el } = await abrirEditable({
        calificaciones: [{ id: 50, evaluacionId: 21, estudianteId: 300, resultado: 5 }],
      });
      const nota = campo(el, 300)!;
      expect(nota.value).toBe('5,0');
      escribir(harness, nota, '5');
      salir(harness, nota);

      expect(nota.value).toBe('5,0');
      expect(estado(el, 300)).toBe('');
      expect(contador(el)).toBe('No hay cambios sin guardar');
    });

    it.each([
      ['abc', 'Escribe un número, por ejemplo 5,5'],
      ['5,55', 'Usa un decimal como máximo, por ejemplo 5,5'],
      ['0,9', 'La nota debe estar entre 1,0 y 7,0'],
      ['7,1', 'La nota debe estar entre 1,0 y 7,0'],
    ])('"%s" muestra "%s" al salir, asociado al campo', async (escrito, mensaje) => {
      const { harness, el } = await abrirEditable();
      const nota = campo(el, 301)!;
      escribir(harness, nota, escrito);
      expect(estado(el, 301)).toBe('Sin guardar');

      salir(harness, nota);
      expect(nota.value).toBe(escrito);
      expect(estado(el, 301)).toBe(mensaje);
      expect(nota.getAttribute('aria-invalid')).toBe('true');
      expect(nota.getAttribute('aria-describedby')).toBe('error-nota-301');
      expect(texto(el.querySelector('#error-nota-301'))).toBe(mensaje);
      expect(el.querySelector('#error-nota-301')!.className).toContain('text-sige-rojo-alerta');
      expect(contador(el)).toBe('1 cambio sin guardar');
    });

    it('vaciar una nota guardada es un error de la fila', async () => {
      const { harness, el } = await abrirEditable();
      const nota = campo(el, 300)!;
      escribir(harness, nota, '');
      salir(harness, nota);
      expect(estado(el, 300)).toBe(
        'Una nota guardada no se puede borrar. Escribe otra nota o deshaz el cambio.',
      );
    });

    it('dejar vacía una fila sin nota no es error ni cambio', async () => {
      const { harness, el } = await abrirEditable();
      const nota = campo(el, 301)!;
      escribir(harness, nota, '6');
      escribir(harness, nota, '');
      salir(harness, nota);
      expect(estado(el, 301)).toBe('');
      expect(contador(el)).toBe('No hay cambios sin guardar');
    });

    it('Escape restaura la nota guardada y quita el error', async () => {
      const { harness, el } = await abrirEditable();
      const nota = campo(el, 300)!;
      escribir(harness, nota, 'abc');
      salir(harness, nota);
      expect(estado(el, 300)).toBe('Escribe un número, por ejemplo 5,5');

      escribir(harness, nota, 'abcd');
      tecla(harness, nota, 'Escape');
      expect(nota.value).toBe('5,5');
      expect(estado(el, 300)).toBe('');
      expect(nota.getAttribute('aria-invalid')).toBeNull();
      expect(contador(el)).toBe('No hay cambios sin guardar');
    });

    it('Enter baja a la nota siguiente, Shift+Enter sube y en la última Enter va a Guardar, sin guardar', async () => {
      const { harness, el } = await abrirEditable();
      const [a, b, c] = IDS.map((id) => campo(el, id)!);

      a.focus();
      const enter = tecla(harness, a, 'Enter');
      expect(enter.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(b);

      tecla(harness, b, 'Enter', true);
      expect(document.activeElement).toBe(a);

      tecla(harness, a, 'Enter', true);
      expect(document.activeElement).toBe(a);

      c.focus();
      tecla(harness, c, 'Enter');
      expect(document.activeElement).toBe(el.querySelector('button.guardar'));
      http.expectNone((r) => r.url === URL_CALIFICACIONES);
    });

    it('Enter salta los campos deshabilitados (nombre sin cargar)', async () => {
      const { harness, el } = await abrirListo(undefined, { matriculas: IDS.map((id, i) => matricula(i + 1, id)) });
      responderNombre(300);
      http.expectOne(`${URL_ESTUDIANTES}/301`).flush(null, { status: 500, statusText: 'Error' });
      responderNombre(302);
      await asentar(harness);
      el.setAttribute('data-prueba', '');
      document.body.appendChild(el);

      const a = campo(el, 300)!;
      a.focus();
      tecla(harness, a, 'Enter');
      expect(document.activeElement).toBe(campo(el, 302));
    });

    it('Enter al salir valida y normaliza la fila que se deja', async () => {
      const { harness, el } = await abrirEditable();
      const a = campo(el, 301)!;
      escribir(harness, a, '4.5');
      tecla(harness, a, 'Enter');
      // El navegador dispara `blur` al mover el foco; en jsdom `focus()` también lo hace.
      harness.detectChanges();
      expect(a.value).toBe('4,5');
      expect(document.activeElement).toBe(campo(el, 302));
    });

    it('una nota bajo 4,0 usa el rojo de alerta y muestra "Bajo 4,0", guardada o escrita', async () => {
      const { harness, el } = await abrirEditable({
        calificaciones: [{ id: 50, evaluacionId: 21, estudianteId: 300, resultado: 3.5 }],
      });
      const guardada = campo(el, 300)!;
      expect(guardada.className).toContain('text-sige-rojo-alerta');
      expect(texto(el.querySelector('#bajo-300'))).toBe('Bajo 4,0');
      expect(guardada.getAttribute('aria-describedby')).toBe('bajo-300');

      const escrita = campo(el, 301)!;
      expect(el.querySelector('#bajo-301')).toBeNull();
      escribir(harness, escrita, '3,9');
      expect(texto(el.querySelector('#bajo-301'))).toBe('Bajo 4,0');
      escribir(harness, escrita, '4');
      expect(el.querySelector('#bajo-301')).toBeNull();
      expect(escrita.className).not.toContain('text-sige-rojo-alerta');
    });

    it('con el subperiodo CERRADO, las notas bajo 4,0 también se marcan', async () => {
      const { el } = await abrirListo(undefined, {
        subperiodos: [{ ...SUBPERIODOS[0], estado: 'CERRADO' }],
        calificaciones: [{ id: 50, evaluacionId: 21, estudianteId: 300, resultado: 3.5 }],
      });
      const nota = filas(el)[0].querySelector('.nota-texto')!;
      expect(texto(nota)).toBe('3,5 Bajo 4,0');
      expect(nota.className).toContain('text-sige-rojo-alerta');
      expect(el.querySelector('.acciones')).toBeNull();
    });

    it('el contador cuenta las filas cambiadas o con error', async () => {
      const { harness, el } = await abrirEditable();
      expect(contador(el)).toBe('No hay cambios sin guardar');
      escribir(harness, campo(el, 300)!, '6');
      escribir(harness, campo(el, 301)!, 'abc');
      salir(harness, campo(el, 301)!);
      escribir(harness, campo(el, 302)!, '7');
      expect(contador(el)).toBe('3 cambios sin guardar');
    });

    describe('salir sin guardar', () => {
      it('sin cambios no pide confirmación', async () => {
        const { harness, router } = await abrirEditable();
        await harness.navigateByUrl('/evaluaciones');
        expect(preguntar).not.toHaveBeenCalled();
        expect(router.url).toBe('/evaluaciones');
      });

      it('con cambios pide confirmación y "Seguir editando" se queda', async () => {
        const { harness, el, router } = await abrirEditable();
        escribir(harness, campo(el, 301)!, '6');
        el.querySelector<HTMLAnchorElement>('a.volver')!.click();
        await asentar(harness);
        expect(preguntar).toHaveBeenCalledTimes(1);

        respuestaSalida.next(false);
        respuestaSalida.complete();
        await asentar(harness);
        expect(router.url).toBe('/evaluaciones/21/calificaciones?asignacion=40&subperiodo=9');
        expect(campo(el, 301)!.value).toBe('6');
      });

      it('una fila con error también pide confirmación', async () => {
        const { harness, el } = await abrirEditable();
        escribir(harness, campo(el, 300)!, '');
        salir(harness, campo(el, 300)!);
        el.querySelector<HTMLAnchorElement>('a.volver')!.click();
        await asentar(harness);
        expect(preguntar).toHaveBeenCalledTimes(1);
        respuestaSalida.next(false);
        respuestaSalida.complete();
        await asentar(harness);
      });

      it('con cambios, recargar o cerrar la pestaña activa el aviso nativo; sin cambios no', async () => {
        const { harness, el } = await abrirEditable();
        const sinCambios = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(sinCambios);
        expect(sinCambios.defaultPrevented).toBe(false);

        escribir(harness, campo(el, 301)!, '6');
        const conCambios = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(conCambios);
        expect(conCambios.defaultPrevented).toBe(true);
      });
    });

    describe('guardar', () => {
      const boton = (el: HTMLElement) => el.querySelector<HTMLButtonElement>('button.guardar')!;
      const aviso = (el: HTMLElement) => texto(el.querySelector('[role="status"].aviso-guardado'));

      function guardar(harness: RouterTestingHarness, el: HTMLElement): void {
        boton(el).click();
        harness.detectChanges();
      }

      const posts = () => http.match((r) => r.url === URL_CALIFICACIONES && r.method === 'POST');
      const patches = () => http.match((r) => r.url.startsWith(`${URL_CALIFICACIONES}/`) && r.method === 'PATCH');

      /** La recarga de notas que llega al terminar de guardar. */
      function recargar(calificaciones: Calificacion[]): void {
        const req = http.expectOne((r) => r.url === URL_CALIFICACIONES && r.method === 'GET');
        expect(req.request.params.get('evaluacionId')).toBe('21');
        req.flush(calificaciones);
      }

      it('sin cambios avisa "No hay notas nuevas ni modificadas" y no envía nada', async () => {
        const { harness, el } = await abrirEditable();
        guardar(harness, el);
        expect(aviso(el)).toBe('No hay notas nuevas ni modificadas');
        http.expectNone((r) => r.url.startsWith(URL_CALIFICACIONES));
      });

      it('con alguna fila inválida no envía ninguna, resume los errores y lleva el foco a la primera', async () => {
        const { harness, el } = await abrirEditable();
        escribir(harness, campo(el, 300)!, '6');
        escribir(harness, campo(el, 301)!, '0,9');
        escribir(harness, campo(el, 302)!, 'abc');
        campo(el, 302)!.blur();
        guardar(harness, el);

        const resumen = el.querySelector('[role="alert"] .resumen-errores');
        expect(texto(resumen)).toBe('Revisa 2 notas antes de guardar');
        expect(document.activeElement).toBe(campo(el, 301));
        expect(estado(el, 301)).toBe('La nota debe estar entre 1,0 y 7,0');
        expect(estado(el, 302)).toBe('Escribe un número, por ejemplo 5,5');
        expect(estado(el, 300)).toBe('Sin guardar');
        http.expectNone((r) => r.url.startsWith(URL_CALIFICACIONES));
      });

      it('envía solo las cambiadas: POST para las nuevas y PATCH para las que tienen nota, sin actor', async () => {
        const { harness, el } = await abrirEditable();
        escribir(harness, campo(el, 300)!, '6');
        escribir(harness, campo(el, 301)!, '5.5');
        guardar(harness, el);

        const [post] = posts();
        expect(post.request.body).toEqual({ evaluacionId: 21, estudianteId: 301, resultado: 5.5 });
        const [patch] = patches();
        expect(patch.request.url).toBe(`${URL_CALIFICACIONES}/50`);
        expect(patch.request.body).toEqual({ resultado: 6 });
        http.expectNone((r) => r.method === 'POST' || r.method === 'PATCH');

        post.flush({ id: 60, evaluacionId: 21, estudianteId: 301, resultado: 5.5 });
        patch.flush(null, { status: 204, statusText: 'No Content' });
        await asentar(harness);
        recargar([
          { id: 50, evaluacionId: 21, estudianteId: 300, resultado: 6 },
          { id: 60, evaluacionId: 21, estudianteId: 301, resultado: 5.5 },
        ]);
        await asentar(harness);

        expect(estado(el, 300)).toBe('Guardada');
        expect(estado(el, 301)).toBe('Guardada');
        expect(aviso(el)).toBe('Se guardaron 2 notas');
        expect(contador(el)).toBe('No hay cambios sin guardar');
        expect(texto(el.querySelector('.progreso'))).toBe('2 de 3 estudiantes con nota');
      });

      it('nunca envía más de 4 a la vez', async () => {
        const ids = [300, 301, 302, 303, 304, 305];
        const { harness, el } = await abrirListo(undefined, {
          matriculas: ids.map((id, i) => matricula(i + 1, id)),
          calificaciones: [],
        });
        for (const id of ids) responderNombre(id);
        await asentar(harness);
        for (const id of ids) escribir(harness, campo(el, id)!, '6');
        guardar(harness, el);

        const primeras = posts();
        expect(primeras.map((r) => r.request.body.estudianteId)).toEqual([300, 301, 302, 303]);
        primeras[0].flush({ id: 1, evaluacionId: 21, estudianteId: 300, resultado: 6 });
        const quinta = posts();
        expect(quinta.map((r) => r.request.body.estudianteId)).toEqual([304]);

        for (const req of [...primeras.slice(1), ...quinta]) {
          req.flush({ id: req.request.body.estudianteId, evaluacionId: 21, estudianteId: req.request.body.estudianteId, resultado: 6 });
        }
        const sexta = posts();
        expect(sexta.map((r) => r.request.body.estudianteId)).toEqual([305]);
        sexta[0].flush({ id: 305, evaluacionId: 21, estudianteId: 305, resultado: 6 });
        await asentar(harness);
        recargar([]);
        await asentar(harness);
        expect(aviso(el)).toBe('Se guardaron 6 notas');
      });

      it('mientras guarda, Guardar queda deshabilitado con "Guardando…", los campos en solo lectura y no duplica', async () => {
        const { harness, el } = await abrirEditable();
        escribir(harness, campo(el, 301)!, '6');
        guardar(harness, el);

        expect(boton(el).disabled).toBe(true);
        expect(texto(boton(el))).toBe('Guardando…');
        expect(campo(el, 301)!.readOnly).toBe(true);
        expect(estado(el, 301)).toBe('Guardando…');
        guardar(harness, el);
        tecla(harness, campo(el, 301)!, 'Escape');

        const [post] = posts();
        http.expectNone((r) => r.method === 'POST');
        post.flush({ id: 60, evaluacionId: 21, estudianteId: 301, resultado: 6 });
        await asentar(harness);
        recargar([]);
        await asentar(harness);
        expect(boton(el).disabled).toBe(false);
        expect(texto(boton(el))).toBe('Guardar');
        expect(campo(el, 301)!.readOnly).toBe(false);
      });

      it('con fallos parciales, las exitosas quedan "Guardada" y las fallidas editables con su mensaje', async () => {
        const { harness, el } = await abrirEditable();
        escribir(harness, campo(el, 301)!, '6');
        escribir(harness, campo(el, 302)!, '4,5');
        guardar(harness, el);

        const [ok, falla] = posts();
        ok.flush({ id: 61, evaluacionId: 21, estudianteId: 301, resultado: 6 });
        falla.flush({ mensaje: 'El estudiante no existe' }, { status: 422, statusText: 'Unprocessable' });
        await asentar(harness);
        recargar([CALIFICACIONES[0], { id: 61, evaluacionId: 21, estudianteId: 301, resultado: 6 }]);
        // El 422 hace revisar si el subperiodo se cerró: sigue abierto.
        http.expectOne(`${URL}/periodos-academicos/2/subperiodos`).flush(SUBPERIODOS);
        await asentar(harness);

        expect(estado(el, 301)).toBe('Guardada');
        expect(estado(el, 302)).toBe('El estudiante no existe');
        expect(campo(el, 302)!.value).toBe('4,5');
        expect(campo(el, 302)!.readOnly).toBe(false);
        expect(aviso(el)).toBe('Se guardó 1 nota. 1 no se pudo guardar.');
        expect(contador(el)).toBe('1 cambio sin guardar');

        // Reintentar: solo la fallida.
        guardar(harness, el);
        const [otra] = posts();
        expect(otra.request.body).toEqual({ evaluacionId: 21, estudianteId: 302, resultado: 4.5 });
        otra.flush({ id: 62, evaluacionId: 21, estudianteId: 302, resultado: 4.5 });
        await asentar(harness);
        recargar([]);
        await asentar(harness);
      });

      it('un 409 toma la nota del servidor, conserva lo escrito y el siguiente Guardar hace PATCH', async () => {
        const { harness, el } = await abrirEditable();
        escribir(harness, campo(el, 301)!, '6');
        guardar(harness, el);

        posts()[0].flush({ mensaje: 'Ya existe' }, { status: 409, statusText: 'Conflict' });
        await asentar(harness);
        recargar([CALIFICACIONES[0], { id: 70, evaluacionId: 21, estudianteId: 301, resultado: 5 }]);
        await asentar(harness);

        expect(estado(el, 301)).toBe('Este estudiante ya tenía nota (5,0). Guarda de nuevo para reemplazarla.');
        // Lo escrito se conserva (normalizado al guardar).
        expect(campo(el, 301)!.value).toBe('6,0');
        expect(aviso(el)).toBe('No se pudo guardar la nota.');

        guardar(harness, el);
        http.expectNone((r) => r.method === 'POST');
        const [patch] = patches();
        expect(patch.request.url).toBe(`${URL_CALIFICACIONES}/70`);
        expect(patch.request.body).toEqual({ resultado: 6 });
        patch.flush(null, { status: 204, statusText: 'No Content' });
        await asentar(harness);
        recargar([CALIFICACIONES[0], { id: 70, evaluacionId: 21, estudianteId: 301, resultado: 6 }]);
        await asentar(harness);
        expect(estado(el, 301)).toBe('Guardada');
      });

      it('un 422 con el subperiodo ya cerrado pasa a modo CERRADO, con el mensaje y sin los cambios', async () => {
        const { harness, el } = await abrirEditable();
        escribir(harness, campo(el, 300)!, '6');
        guardar(harness, el);

        patches()[0].flush({ mensaje: 'El subperiodo está cerrado' }, { status: 422, statusText: 'Unprocessable' });
        await asentar(harness);
        recargar(CALIFICACIONES);
        http.expectOne(`${URL}/periodos-academicos/2/subperiodos`).flush([{ ...SUBPERIODOS[0], estado: 'CERRADO' }]);
        await asentar(harness);

        expect(texto(el.querySelector('.cerrado'))).toBe(
          'Este subperiodo está cerrado. Puedes revisar las notas, pero no modificarlas.',
        );
        expect(el.querySelectorAll('input')).toHaveLength(0);
        expect(el.querySelector('.acciones')).toBeNull();
        expect(texto(filas(el)[0].querySelector('.nota-texto'))).toBe('5,5');
        expect(estado(el, 300)).toBe('El subperiodo está cerrado');
        expect(aviso(el)).toBe('No se pudo guardar la nota.');

        // Ya no hay nada que guardar: salir no pide confirmación.
        await harness.navigateByUrl('/evaluaciones');
        expect(preguntar).not.toHaveBeenCalled();
      });

      it('después de guardar bien, salir no pide confirmación', async () => {
        const { harness, el, router } = await abrirEditable();
        escribir(harness, campo(el, 301)!, '6');
        guardar(harness, el);
        posts()[0].flush({ id: 60, evaluacionId: 21, estudianteId: 301, resultado: 6 });
        await asentar(harness);
        recargar([]);
        await asentar(harness);

        await harness.navigateByUrl('/evaluaciones');
        expect(preguntar).not.toHaveBeenCalled();
        expect(router.url).toBe('/evaluaciones');
      });
    });
  });
});
