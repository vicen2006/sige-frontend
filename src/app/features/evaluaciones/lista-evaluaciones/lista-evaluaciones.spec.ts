import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';
import {
  AsignacionDocente,
  Asignatura,
  Curso,
  NivelEducativo,
  PeriodoAcademico,
  SubperiodoAcademico,
} from '../../../core/academico/academico.models';
import { AuthService } from '../../../core/auth/sesion/auth.service';
import { Pantalla } from '../../../core/layout/pantalla';
import { Evaluacion } from '../../../core/notas/notas.models';
import { ListaEvaluaciones } from './lista-evaluaciones';

const URL = '/api/academico';
const URL_EVALUACIONES = '/api/notas/evaluaciones';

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
const NIVELES: NivelEducativo[] = [
  { id: 1, nombre: '1° Medio' },
  { id: 2, nombre: '2° Medio' },
];
const ASIGNATURAS: Asignatura[] = [
  { id: 1, nombre: 'Matemática' },
  { id: 2, nombre: 'Historia' },
];

function curso(id: number, nivelEducativoId: number, paralelo: string, periodoAcademicoId = 2): Curso {
  return { id, nivelEducativoId, periodoAcademicoId, paralelo, profesorJefePersonaRolId: 99 };
}

function asignacion(
  id: number,
  asignaturaId: number,
  cursoId: number,
  estado: AsignacionDocente['estado'] = 'VIGENTE',
): AsignacionDocente {
  return {
    id,
    docentePersonaRolId: 7,
    asignaturaId,
    cursoId,
    fechaInicioVigencia: '2026-03-01',
    fechaTerminoVigencia: estado === 'VIGENTE' ? null : '2026-06-30',
    estado,
  };
}

function subperiodo(
  id: number,
  nombre: string,
  fechaInicio: string,
  fechaTermino: string,
  estado: SubperiodoAcademico['estado'] = 'ABIERTO',
  periodoAcademicoId = 2,
): SubperiodoAcademico {
  return { id, periodoAcademicoId, nombre, fechaInicio, fechaTermino, estado };
}

const CURSOS: Curso[] = [curso(10, 1, 'A'), curso(11, 2, 'B'), curso(20, 1, 'C', 3)];
/** En 2026: 41 "Historia · 1° Medio A", 40 "Matemática · 1° Medio A", 42 "Matemática · 2° Medio B". */
const ASIGNACIONES: AsignacionDocente[] = [
  asignacion(40, 1, 10),
  asignacion(41, 2, 10),
  asignacion(42, 1, 11),
  asignacion(43, 2, 11, 'NO_VIGENTE'),
];
const SUBPERIODOS_2026: SubperiodoAcademico[] = [
  subperiodo(9, '2do semestre', '2026-07-27', '2026-12-18'),
  subperiodo(8, '1er semestre', '2026-03-03', '2026-07-10', 'CERRADO'),
];

function evaluacion(id: number, nombre: string, fecha: string, ponderacion: number): Evaluacion {
  return { id, asignacionDocenteId: 41, subperiodoAcademicoId: 9, nombre, fecha, ponderacion };
}

/** Los textos usan espacio duro entre el número y "%"; aquí se normaliza para leerlos fácil. */
function texto(el: Element | null): string {
  return el!.textContent!.replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
}

describe('ListaEvaluaciones', () => {
  let http: HttpTestingController;
  const esEscritorio = signal(true);

  beforeEach(() => {
    esEscritorio.set(true);
    // Solo la fecha es falsa: los temporizadores siguen siendo reales.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 8, 1, 12, 0)); // 1 de septiembre de 2026: dentro del 2do semestre

    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'evaluaciones', component: ListaEvaluaciones }]),
        provideLocationMocks(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { personaRolActivo: signal<number | null>(7) } },
        { provide: Pantalla, useValue: { esEscritorio: esEscritorio.asReadonly() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    vi.useRealTimers();
    // Las pruebas de selección no miran la lista: su petición queda sin responder y se cierra aquí.
    // Las que se cancelaron al cambiar la selección ya no se pueden responder.
    http
      .match((r) => r.url === URL_EVALUACIONES)
      .filter((r) => !r.cancelled)
      .forEach((r) => r.flush([]));
    http.verify();
  });

  /** Recursos y navegaciones terminan fuera del ciclo síncrono: se dejan correr varias vueltas. */
  async function asentar(harness: RouterTestingHarness): Promise<void> {
    for (let i = 0; i < 4; i++) {
      harness.detectChanges();
      TestBed.tick();
      await new Promise((listo) => setTimeout(listo));
    }
    harness.detectChanges();
  }

  async function abrir(url = '/evaluaciones') {
    const harness = await RouterTestingHarness.create(url);
    const router = TestBed.inject(Router);
    const navegar = vi.spyOn(router, 'navigate');
    return { harness, el: harness.fixture.nativeElement as HTMLElement, router, navegar };
  }

  function periodos(): TestRequest {
    return http.expectOne((r) => r.url === `${URL}/periodos-academicos`);
  }

  async function responderOferta(
    harness: RouterTestingHarness,
    opciones: { periodos?: PeriodoAcademico[]; cursos?: Curso[]; asignaciones?: AsignacionDocente[] } = {},
  ): Promise<void> {
    const lista = opciones.periodos ?? [PERIODO_2026];
    periodos().flush(lista);
    for (const p of lista) {
      http
        .expectOne((r) => r.url === `${URL}/cursos` && r.params.get('periodoAcademicoId') === String(p.id))
        .flush((opciones.cursos ?? CURSOS).filter((c) => c.periodoAcademicoId === p.id));
    }
    if (lista.length > 0) {
      http.expectOne(`${URL}/niveles-educativos`).flush(NIVELES);
      const req = http.expectOne((r) => r.url === `${URL}/asignaciones-docente`);
      expect(req.request.params.get('docentePersonaRolId')).toBe('7');
      req.flush(opciones.asignaciones ?? ASIGNACIONES);
      http.expectOne(`${URL}/asignaturas`).flush(ASIGNATURAS);
    }
    await asentar(harness);
  }

  function subperiodos(periodoId = 2): TestRequest {
    return http.expectOne(`${URL}/periodos-academicos/${periodoId}/subperiodos`);
  }

  async function responderSubperiodos(
    harness: RouterTestingHarness,
    lista: SubperiodoAcademico[] = SUBPERIODOS_2026,
    periodoId = 2,
  ): Promise<void> {
    subperiodos(periodoId).flush(lista);
    await asentar(harness);
  }

  const opciones = (el: HTMLElement, selector: string) =>
    Array.from(el.querySelectorAll<HTMLOptionElement>(`${selector} option`)).map((o) => o.textContent!.trim());

  const etiqueta = (el: HTMLElement, selector: string) => {
    const select = el.querySelector<HTMLSelectElement>(selector)!;
    return el.querySelector(`label[for="${select.id}"]`)!.textContent!.trim();
  };

  async function elegir(harness: RouterTestingHarness, el: HTMLElement, selector: string, valor: string) {
    const select = el.querySelector<HTMLSelectElement>(selector)!;
    select.value = valor;
    select.dispatchEvent(new Event('change'));
    await asentar(harness);
  }

  it('tiene el título "Evaluaciones"', async () => {
    const { harness, el } = await abrir();
    expect(el.querySelector('h1')!.textContent!.trim()).toBe('Evaluaciones');
    await responderOferta(harness);
    await responderSubperiodos(harness);
  });

  describe('opciones', () => {
    it('muestra el esqueleto mientras carga', async () => {
      const { harness, el } = await abrir();
      expect(el.querySelector('.opciones-cargando')!.textContent).toContain('Cargando tus asignaturas…');
      await responderOferta(harness);
      await responderSubperiodos(harness);
    });

    it('en error muestra "No pudimos cargar tus asignaturas" y Reintentar vuelve a pedir', async () => {
      const { harness, el } = await abrir();
      periodos().flush(null, { status: 500, statusText: 'Error' });
      await asentar(harness);
      expect(el.querySelector('app-estado-error h2')!.textContent!.trim()).toBe('No pudimos cargar tus asignaturas');

      el.querySelector<HTMLButtonElement>('.reintentar')!.click();
      await asentar(harness);
      expect(el.querySelector('.opciones-cargando')).not.toBeNull();
      await responderOferta(harness);
      await responderSubperiodos(harness);
      expect(el.querySelector('app-estado-error')).toBeNull();
      expect(el.querySelector('select.asignacion')).not.toBeNull();
    });

    it('un 403 muestra el mensaje de describirError', async () => {
      const { harness, el } = await abrir();
      periodos().flush({ mensaje: 'Sin acceso' }, { status: 403, statusText: 'Forbidden' });
      await asentar(harness);
      expect(el.querySelector('app-estado-error .mensaje')!.textContent!.trim()).not.toBe('');
    });

    it('sin año abierto muestra el vacío y no pide más', async () => {
      const { harness, el } = await abrir();
      await responderOferta(harness, { periodos: [] });
      expect(el.querySelector('app-estado-vacio h2')!.textContent!.trim()).toBe('No hay un año escolar abierto');
    });

    it('sin asignaciones vigentes muestra "No tienes asignaturas asignadas este año"', async () => {
      const { harness, el, router } = await abrir();
      await responderOferta(harness, { asignaciones: [asignacion(43, 2, 11, 'NO_VIGENTE')] });
      expect(el.querySelector('app-estado-vacio h2')!.textContent!.trim()).toBe(
        'No tienes asignaturas asignadas este año',
      );
      expect(el.querySelector('select.asignacion')).toBeNull();
      expect(router.url).toBe('/evaluaciones');
    });

    it('ofrece solo asignaciones VIGENTE, con nombre "Asignatura · Curso", ordenadas y con etiqueta', async () => {
      const { harness, el } = await abrir();
      await responderOferta(harness);
      await responderSubperiodos(harness);

      expect(etiqueta(el, 'select.asignacion')).toBe('Asignatura y curso');
      expect(opciones(el, 'select.asignacion')).toEqual([
        'Historia · 1° Medio A',
        'Matemática · 1° Medio A',
        'Matemática · 2° Medio B',
      ]);
      expect(el.querySelector('select.periodo')).toBeNull();
    });
  });

  describe('selección por defecto y URL', () => {
    it('sin params elige la primera asignación y el subperiodo de hoy, con replaceUrl', async () => {
      const { harness, el, router, navegar } = await abrir();
      await responderOferta(harness);
      expect(router.url).toBe('/evaluaciones?asignacion=41');
      await responderSubperiodos(harness);

      expect(router.url).toBe('/evaluaciones?asignacion=41&subperiodo=9');
      expect(navegar).toHaveBeenCalledTimes(2);
      for (const [, extras] of navegar.mock.calls) expect(extras).toEqual(expect.objectContaining({ replaceUrl: true }));
      expect(el.querySelector<HTMLSelectElement>('select.asignacion')!.value).toBe('41');
      expect(el.querySelector<HTMLSelectElement>('select.subperiodo')!.value).toBe('9');
    });

    it('si hoy no cae en ningún subperiodo, elige el primero ABIERTO', async () => {
      vi.setSystemTime(new Date(2026, 6, 20, 12, 0)); // vacaciones de invierno
      const { harness, router } = await abrir('/evaluaciones?asignacion=40');
      await responderOferta(harness);
      await responderSubperiodos(harness);
      expect(router.url).toBe('/evaluaciones?asignacion=40&subperiodo=9');
    });

    it('si todos están cerrados y hoy no cae en ninguno, elige el último', async () => {
      vi.setSystemTime(new Date(2026, 11, 21, 12, 0));
      const { harness, router } = await abrir('/evaluaciones?asignacion=40');
      await responderOferta(harness);
      await responderSubperiodos(harness, SUBPERIODOS_2026.map((s) => ({ ...s, estado: 'CERRADO' as const })));
      expect(router.url).toBe('/evaluaciones?asignacion=40&subperiodo=9');
    });

    it('con params válidos (recarga) muestra la misma selección sin reescribir la URL', async () => {
      const { harness, el, router, navegar } = await abrir('/evaluaciones?asignacion=42&subperiodo=8');
      await responderOferta(harness);
      await responderSubperiodos(harness);

      expect(navegar).not.toHaveBeenCalled();
      expect(router.url).toBe('/evaluaciones?asignacion=42&subperiodo=8');
      expect(el.querySelector<HTMLSelectElement>('select.asignacion')!.value).toBe('42');
      expect(el.querySelector<HTMLSelectElement>('select.subperiodo')!.value).toBe('8');
    });

    it.each([
      ['mal formados', '/evaluaciones?asignacion=abc&subperiodo=x', '/evaluaciones?asignacion=41&subperiodo=9'],
      ['asignación no ofrecida', '/evaluaciones?asignacion=999&subperiodo=8', '/evaluaciones?asignacion=41&subperiodo=8'],
      ['asignación NO_VIGENTE', '/evaluaciones?asignacion=43&subperiodo=8', '/evaluaciones?asignacion=41&subperiodo=8'],
      ['subperiodo de otro año', '/evaluaciones?asignacion=40&subperiodo=77', '/evaluaciones?asignacion=40&subperiodo=9'],
    ])('params inválidos (%s) se corrigen con replaceUrl', async (_caso, entrada, esperada) => {
      const { harness, router, navegar } = await abrir(entrada);
      await responderOferta(harness);
      await responderSubperiodos(harness);

      expect(router.url).toBe(esperada);
      expect(navegar).toHaveBeenCalled();
      for (const [, extras] of navegar.mock.calls) expect(extras).toEqual(expect.objectContaining({ replaceUrl: true }));
    });

    it('cambiar a una asignación del mismo año conserva el subperiodo y no vuelve a pedir subperiodos', async () => {
      const { harness, el, router, navegar } = await abrir('/evaluaciones?asignacion=41&subperiodo=8');
      await responderOferta(harness);
      await responderSubperiodos(harness);

      await elegir(harness, el, 'select.asignacion', '42');
      expect(router.url).toBe('/evaluaciones?asignacion=42&subperiodo=8');
      expect(navegar).toHaveBeenCalledWith([], expect.objectContaining({ replaceUrl: false }));
      http.expectNone(`${URL}/periodos-academicos/2/subperiodos`);
    });

    it('cambiar de subperiodo lo escribe en la URL', async () => {
      const { harness, el, router } = await abrir('/evaluaciones?asignacion=41&subperiodo=9');
      await responderOferta(harness);
      await responderSubperiodos(harness);

      await elegir(harness, el, 'select.subperiodo', '8');
      expect(router.url).toBe('/evaluaciones?asignacion=41&subperiodo=8');
    });

    it('con varios años muestra "Año escolar" (el más reciente primero) y filtra las asignaciones', async () => {
      const { harness, el, router } = await abrir();
      await responderOferta(harness, {
        periodos: [PERIODO_2026, PERIODO_2027],
        asignaciones: [...ASIGNACIONES, asignacion(44, 1, 20)],
      });
      await responderSubperiodos(harness, [subperiodo(30, '1er semestre', '2027-03-01', '2027-07-09', 'ABIERTO', 3)], 3);

      expect(etiqueta(el, 'select.periodo')).toBe('Año escolar');
      expect(opciones(el, 'select.periodo')).toEqual(['2027', '2026']);
      expect(opciones(el, 'select.asignacion')).toEqual(['Matemática · 1° Medio C']);
      expect(router.url).toBe('/evaluaciones?asignacion=44&subperiodo=30');

      // Otro año: primera asignación de ese año y su subperiodo por defecto.
      await elegir(harness, el, 'select.periodo', '2');
      await responderSubperiodos(harness);
      expect(router.url).toBe('/evaluaciones?asignacion=41&subperiodo=9');
      expect(el.querySelector<HTMLSelectElement>('select.periodo')!.value).toBe('2');
      expect(opciones(el, 'select.asignacion')).toHaveLength(3);
    });

    it('un año sin asignaciones del docente muestra el vacío y deja cambiar de año', async () => {
      const { harness, el, router } = await abrir();
      await responderOferta(harness, { periodos: [PERIODO_2026, PERIODO_2027] });
      await responderSubperiodos(harness);
      expect(router.url).toBe('/evaluaciones?asignacion=41&subperiodo=9');

      await elegir(harness, el, 'select.periodo', '3');
      expect(router.url).toBe('/evaluaciones');
      expect(el.querySelector('app-estado-vacio h2')!.textContent!.trim()).toBe(
        'No tienes asignaturas asignadas este año',
      );
      expect(el.querySelector<HTMLSelectElement>('select.periodo')!.value).toBe('3');
    });
  });

  describe('subperiodos', () => {
    it('se ordenan por fecha de inicio, los cerrados dicen "· Cerrado" y el selector tiene etiqueta', async () => {
      const { harness, el } = await abrir('/evaluaciones?asignacion=41&subperiodo=9');
      await responderOferta(harness);
      await responderSubperiodos(harness);

      expect(etiqueta(el, 'select.subperiodo')).toBe('Subperiodo');
      expect(opciones(el, 'select.subperiodo')).toEqual(['1er semestre · Cerrado', '2do semestre']);
    });

    it('muestra el rango del subperiodo elegido', async () => {
      const { harness, el } = await abrir('/evaluaciones?asignacion=41&subperiodo=9');
      await responderOferta(harness);
      await responderSubperiodos(harness);
      expect(el.querySelector('.rango')!.textContent!.trim()).toBe('Del 27-07-2026 al 18-12-2026');
    });

    it('muestra el esqueleto mientras cargan', async () => {
      const { harness, el } = await abrir('/evaluaciones?asignacion=41&subperiodo=9');
      await responderOferta(harness);
      expect(el.querySelector('.subperiodos-cargando')!.textContent).toContain('Cargando subperiodos…');
      await responderSubperiodos(harness);
    });

    it('en error muestra "No pudimos cargar los subperiodos" y Reintentar vuelve a pedir', async () => {
      const { harness, el } = await abrir('/evaluaciones?asignacion=41&subperiodo=9');
      await responderOferta(harness);
      subperiodos().flush(null, { status: 500, statusText: 'Error' });
      await asentar(harness);
      expect(el.querySelector('app-estado-error h2')!.textContent!.trim()).toBe('No pudimos cargar los subperiodos');

      el.querySelector<HTMLButtonElement>('.reintentar')!.click();
      await asentar(harness);
      await responderSubperiodos(harness);
      expect(el.querySelector('app-estado-error')).toBeNull();
      expect(el.querySelector('select.subperiodo')).not.toBeNull();
    });

    it('sin subperiodos muestra "Este año escolar aún no tiene subperiodos" y quita el param', async () => {
      const { harness, el, router } = await abrir('/evaluaciones?asignacion=41&subperiodo=9');
      await responderOferta(harness);
      await responderSubperiodos(harness, []);

      expect(el.querySelector('app-estado-vacio h2')!.textContent!.trim()).toBe(
        'Este año escolar aún no tiene subperiodos',
      );
      expect(el.querySelector('select.subperiodo')).toBeNull();
      expect(router.url).toBe('/evaluaciones?asignacion=41');
    });
  });

  describe('evaluaciones', () => {
    const LISTA = [
      evaluacion(1, 'Prueba 1', '2026-08-03', 30),
      evaluacion(2, 'Disertación', '2026-09-14', 20),
      evaluacion(3, 'Prueba 2', '2026-10-05', 30),
    ];

    /** Abre con asignación 41 y el subperiodo indicado ya válidos (8 cerrado, 9 abierto). */
    async function abrirCon(subperiodoId = 9) {
      const abierto = await abrir(`/evaluaciones?asignacion=41&subperiodo=${subperiodoId}`);
      await responderOferta(abierto.harness);
      await responderSubperiodos(abierto.harness);
      return abierto;
    }

    function evaluaciones(): TestRequest {
      return http.expectOne((r) => r.url === URL_EVALUACIONES);
    }

    async function responderEvaluaciones(
      harness: RouterTestingHarness,
      cuerpo: Evaluacion[] | null,
      opciones: { status?: number; statusText?: string } = {},
    ): Promise<void> {
      evaluaciones().flush(cuerpo, opciones);
      await asentar(harness);
    }

    it('pide las de la asignación y el subperiodo elegidos', async () => {
      await abrirCon();
      const req = evaluaciones();
      expect(req.request.params.get('asignacionDocenteId')).toBe('41');
      expect(req.request.params.get('subperiodoAcademicoId')).toBe('9');
      req.flush([]);
    });

    it('muestra filas de esqueleto mientras cargan', async () => {
      const { harness, el } = await abrirCon();
      expect(el.querySelector('.evaluaciones-cargando')!.textContent).toContain('Cargando evaluaciones…');
      await responderEvaluaciones(harness, []);
    });

    it('escritorio: tabla con caption, fecha dd-mm-aaaa y ponderación "30 %", en el orden del backend', async () => {
      const { harness, el } = await abrirCon();
      await responderEvaluaciones(harness, LISTA);

      const tabla = el.querySelector('table')!;
      expect(texto(tabla.querySelector('caption'))).toBe('Evaluaciones de Historia · 1° Medio A, 2do semestre');
      expect(Array.from(tabla.querySelectorAll('th')).map((th) => texto(th))).toEqual([
        'Nombre',
        'Fecha',
        'Ponderación',
        'Notas',
      ]);
      const filas = Array.from(tabla.querySelectorAll('tbody tr'));
      expect(filas.map((f) => f.getAttribute('data-evaluacion'))).toEqual(['1', '2', '3']);
      expect(texto(filas[0].querySelector('.nombre'))).toBe('Prueba 1');
      expect(texto(filas[0].querySelector('.fecha'))).toBe('03-08-2026');
      expect(filas[0].querySelector('time')!.getAttribute('datetime')).toBe('2026-08-03');
      expect(texto(filas[0].querySelector('.ponderacion'))).toBe('30 %');
    });

    it('las filas no son interactivas: lo único que se activa es el enlace de notas', async () => {
      const { harness, el } = await abrirCon();
      await responderEvaluaciones(harness, LISTA);
      const tbody = el.querySelector('tbody')!;
      const interactivos = Array.from(tbody.querySelectorAll('a, button, [tabindex]'));
      expect(interactivos).toHaveLength(3);
      expect(interactivos.every((n) => n.matches('td.notas > a.calificar'))).toBe(true);
    });

    describe('enlace a las notas', () => {
      const enlaces = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLAnchorElement>('a.calificar'));

      it('escritorio, subperiodo ABIERTO: "Calificar" lleva a las notas de cada evaluación con la selección', async () => {
        const { harness, el } = await abrirCon(9);
        await responderEvaluaciones(harness, LISTA);

        const lista = enlaces(el);
        expect(lista).toHaveLength(3);
        expect(lista.every((a) => a.closest('td.notas') !== null)).toBe(true);
        expect(texto(lista[0])).toBe('Calificar: Prueba 1');
        expect(lista[0].querySelector('.sr-only')!.textContent).toBe(': Prueba 1');
        expect(lista.map((a) => a.getAttribute('href'))).toEqual([
          '/evaluaciones/1/calificaciones?asignacion=41&subperiodo=9',
          '/evaluaciones/2/calificaciones?asignacion=41&subperiodo=9',
          '/evaluaciones/3/calificaciones?asignacion=41&subperiodo=9',
        ]);
      });

      it('subperiodo CERRADO: el enlace dice "Ver notas"', async () => {
        const { harness, el } = await abrirCon(8);
        await responderEvaluaciones(harness, LISTA);

        const lista = enlaces(el);
        expect(lista.map((a) => texto(a))).toEqual([
          'Ver notas: Prueba 1',
          'Ver notas: Disertación',
          'Ver notas: Prueba 2',
        ]);
        expect(lista[1].getAttribute('href')).toBe('/evaluaciones/2/calificaciones?asignacion=41&subperiodo=8');
      });

      it.each([
        [9, 'Calificar'],
        [8, 'Ver notas'],
      ])('móvil, subperiodo %i: cada fila tiene "%s"', async (subperiodoId, visible) => {
        esEscritorio.set(false);
        const { harness, el } = await abrirCon(subperiodoId);
        await responderEvaluaciones(harness, LISTA);

        const lista = enlaces(el);
        expect(lista).toHaveLength(3);
        expect(lista.every((a) => a.closest('li.tarjeta') !== null)).toBe(true);
        expect(lista[2].firstChild!.textContent!.trim()).toBe(visible);
        expect(lista[2].getAttribute('href')).toBe(
          `/evaluaciones/3/calificaciones?asignacion=41&subperiodo=${subperiodoId}`,
        );
      });
    });

    it('móvil: una fila por evaluación con nombre, fecha y ponderación, sin tabla', async () => {
      esEscritorio.set(false);
      const { harness, el } = await abrirCon();
      await responderEvaluaciones(harness, LISTA);

      expect(el.querySelector('table')).toBeNull();
      const lista = el.querySelector('ul.tarjetas')!;
      expect(lista.getAttribute('aria-label')).toBe('Evaluaciones de Historia · 1° Medio A, 2do semestre');
      const tarjetas = lista.querySelectorAll('li.tarjeta');
      expect(tarjetas).toHaveLength(3);
      expect(texto(tarjetas[1].querySelector('.nombre'))).toBe('Disertación');
      expect(texto(tarjetas[1].querySelector('.fecha'))).toBe('14-09-2026');
      expect(texto(tarjetas[1].querySelector('.ponderacion'))).toBe('Ponderación 20 %');
    });

    it.each([
      [[30, 20, 30], 'Suma de ponderaciones: 80 %', 'Faltan 20 % para llegar a 100 %'],
      [[30, 40, 30], 'Suma de ponderaciones: 100 %', 'Las ponderaciones suman 100 %'],
      [[60, 50], 'Suma de ponderaciones: 110 %', 'Supera el 100 % por 10'],
    ])('pie con la suma %o: "%s" y "%s", sin rojo', async (ponderaciones, total, estado) => {
      const { harness, el } = await abrirCon();
      await responderEvaluaciones(
        harness,
        ponderaciones.map((p, i) => evaluacion(i + 1, `Evaluación ${i + 1}`, `2026-08-0${i + 1}`, p)),
      );

      const pie = el.querySelector('.suma')!;
      expect(texto(pie.querySelector('.total'))).toBe(total);
      expect(texto(pie.querySelector('.estado-suma'))).toBe(estado);
      expect(pie.outerHTML).not.toContain('rojo');
      expect(pie.getAttribute('role')).toBeNull();
    });

    it('subperiodo ABIERTO: "Nueva evaluación" lleva al formulario con la selección', async () => {
      const { harness, el } = await abrirCon(9);
      await responderEvaluaciones(harness, LISTA);

      const enlace = el.querySelector<HTMLAnchorElement>('a.nueva')!;
      expect(texto(enlace)).toBe('Nueva evaluación');
      expect(enlace.getAttribute('href')).toBe('/evaluaciones/nueva?asignacion=41&subperiodo=9');
      expect(el.querySelector('.cerrado')).toBeNull();
    });

    it('subperiodo CERRADO: muestra la lista y el aviso con candado, sin "Nueva evaluación"', async () => {
      const { harness, el } = await abrirCon(8);
      await responderEvaluaciones(harness, LISTA);

      expect(el.querySelector('a.nueva')).toBeNull();
      const aviso = el.querySelector('.cerrado')!;
      expect(texto(aviso)).toBe('Este subperiodo está cerrado. Puedes revisar sus evaluaciones, pero no crear nuevas.');
      expect(aviso.querySelector('.icono-candado')!.getAttribute('aria-hidden')).toBe('true');
      expect(el.querySelectorAll('tbody tr')).toHaveLength(3);
      expect(el.querySelector('.suma')).not.toBeNull();
    });

    it('vacío en subperiodo ABIERTO: texto y "Nueva evaluación"', async () => {
      const { harness, el } = await abrirCon(9);
      await responderEvaluaciones(harness, []);

      expect(texto(el.querySelector('app-estado-vacio h2'))).toBe('Aún no hay evaluaciones en este subperiodo');
      expect(el.querySelector('.nueva-vacio')!.getAttribute('href')).toBe(
        '/evaluaciones/nueva?asignacion=41&subperiodo=9',
      );
      expect(el.querySelector('.suma')).toBeNull();
    });

    it('vacío en subperiodo CERRADO: solo el texto', async () => {
      const { harness, el } = await abrirCon(8);
      await responderEvaluaciones(harness, []);

      expect(texto(el.querySelector('app-estado-vacio h2'))).toBe('Aún no hay evaluaciones en este subperiodo');
      expect(el.querySelector('.nueva-vacio')).toBeNull();
      expect(el.querySelector('a.nueva')).toBeNull();
    });

    it('en error muestra "No pudimos cargar las evaluaciones" y Reintentar vuelve a pedir', async () => {
      const { harness, el } = await abrirCon();
      await responderEvaluaciones(harness, null, { status: 500, statusText: 'Error' });
      expect(texto(el.querySelector('app-estado-error h2'))).toBe('No pudimos cargar las evaluaciones');

      el.querySelector<HTMLButtonElement>('app-estado-error .reintentar')!.click();
      await asentar(harness);
      await responderEvaluaciones(harness, LISTA);
      expect(el.querySelector('app-estado-error')).toBeNull();
      expect(el.querySelectorAll('tbody tr')).toHaveLength(3);
    });

    it('cambiar de subperiodo vuelve a pedir la lista', async () => {
      const { harness, el } = await abrirCon(9);
      await responderEvaluaciones(harness, LISTA);

      await elegir(harness, el, 'select.subperiodo', '8');
      const req = evaluaciones();
      expect(req.request.params.get('subperiodoAcademicoId')).toBe('8');
      req.flush([]);
    });
  });

  describe('aviso al volver', () => {
    async function llegarConAviso() {
      const harness = await RouterTestingHarness.create();
      const router = TestBed.inject(Router);
      await router.navigate(['/evaluaciones'], {
        queryParams: { asignacion: 41, subperiodo: 9 },
        state: { aviso: 'Evaluación guardada' },
      });
      await asentar(harness);
      await responderOferta(harness);
      await responderSubperiodos(harness);
      return { harness, el: harness.fixture.nativeElement as HTMLElement };
    }

    it('muestra "Evaluación guardada" en una región aria-live si la navegación lo trae', async () => {
      const { el } = await llegarConAviso();
      const region = el.querySelector('[role="status"] .aviso')!;
      expect(texto(region)).toBe('Evaluación guardada');
    });

    it('lo quita del historial para que recargar no lo repita', async () => {
      await llegarConAviso();
      const estado = TestBed.inject(Location).getState() as Record<string, unknown> | null;
      expect(estado?.['aviso']).toBeUndefined();
      expect(TestBed.inject(Location).path()).toBe('/evaluaciones?asignacion=41&subperiodo=9');
    });

    it('desaparece con la siguiente acción', async () => {
      const { harness, el } = await llegarConAviso();
      await elegir(harness, el, 'select.subperiodo', '8');
      expect(el.querySelector('.aviso')).toBeNull();
    });

    it('sin aviso en la navegación no muestra nada', async () => {
      const { harness, el } = await abrir('/evaluaciones?asignacion=41&subperiodo=9');
      await responderOferta(harness);
      await responderSubperiodos(harness);
      expect(el.querySelector('.aviso')).toBeNull();
    });
  });

  it('es navegable con teclado: selects nativos y sin tabindex negativo', async () => {
    const { harness, el } = await abrir('/evaluaciones?asignacion=41&subperiodo=9');
    await responderOferta(harness);
    await responderSubperiodos(harness);

    const selects = el.querySelectorAll<HTMLSelectElement>('select');
    expect(selects).toHaveLength(2);
    selects.forEach((s) => expect(s.tabIndex).toBe(0));
    expect(el.querySelectorAll('[tabindex="-1"]')).toHaveLength(0);
  });
});
