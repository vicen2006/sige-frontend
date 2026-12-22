import { provideLocationMocks } from '@angular/common/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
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

/** Normaliza el espacio duro de "30 %" y los saltos de línea del template. */
function texto(el: Element | null): string | null {
  return el ? el.textContent!.replace(/ /g, ' ').replace(/\s+/g, ' ').trim() : null;
}

describe('CalificacionesEvaluacion', () => {
  let http: HttpTestingController;

  beforeEach(() => {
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
        { provide: AuthService, useValue: { personaRolActivo: signal<number | null>(7) } },
        { provide: ConfirmacionSalida, useValue: { preguntar: vi.fn() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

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

  /** Responde la segunda tanda: subperiodos del año, matrículas ACTIVA del curso y notas de la evaluación. */
  function responderDetalle(subperiodos: SubperiodoAcademico[] = SUBPERIODOS): void {
    http.expectOne(`${URL}/periodos-academicos/2/subperiodos`).flush(subperiodos);
    const matriculas = http.expectOne((r) => r.url === `${URL}/matriculas`);
    expect(matriculas.request.params.get('cursoId')).toBe('10');
    expect(matriculas.request.params.get('estado')).toBe('ACTIVA');
    matriculas.flush(MATRICULAS);
    const calificaciones = http.expectOne((r) => r.url === URL_CALIFICACIONES);
    expect(calificaciones.request.params.get('evaluacionId')).toBe('21');
    calificaciones.flush(CALIFICACIONES);
  }

  async function abrirListo(url?: string) {
    const abierto = await abrir(url);
    pedirEvaluacion().flush(EVALUACION);
    responderOferta();
    await asentar(abierto.harness);
    responderDetalle();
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
      http.expectNone(() => true);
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
      responderDetalle([{ ...SUBPERIODOS[0], id: 77 }]);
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
});
