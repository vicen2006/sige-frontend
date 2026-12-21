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
  NivelEducativo,
  PeriodoAcademico,
  SubperiodoAcademico,
} from '../../../core/academico/academico.models';
import { AuthService } from '../../../core/auth/sesion/auth.service';
import { salidaSinGuardarGuard } from '../../../core/navegacion/salida-sin-guardar.guard';
import { Evaluacion } from '../../../core/notas/notas.models';
import { ConfirmacionSalida } from '../../../shared/confirmar-salida/confirmar-salida';
import { NuevaEvaluacion } from './nueva-evaluacion';

@Component({ template: '<p>lista</p>' })
class ListaFalsa {}

const URL = '/api/academico';
const URL_EVALUACIONES = '/api/notas/evaluaciones';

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

function asignacion(id: number, estado: AsignacionDocente['estado'] = 'VIGENTE'): AsignacionDocente {
  return {
    id,
    docentePersonaRolId: 7,
    asignaturaId: 1,
    cursoId: 10,
    fechaInicioVigencia: '2026-03-01',
    fechaTerminoVigencia: estado === 'VIGENTE' ? null : '2026-06-30',
    estado,
  };
}

const SUBPERIODOS: SubperiodoAcademico[] = [
  { id: 8, periodoAcademicoId: 2, nombre: '1er semestre', fechaInicio: '2026-03-03', fechaTermino: '2026-07-10', estado: 'CERRADO' },
  { id: 9, periodoAcademicoId: 2, nombre: '2do semestre', fechaInicio: '2026-07-27', fechaTermino: '2026-12-18', estado: 'ABIERTO' },
];

function evaluacion(id: number, ponderacion: number): Evaluacion {
  return { id, asignacionDocenteId: 40, subperiodoAcademicoId: 9, nombre: `Evaluación ${id}`, fecha: '2026-08-10', ponderacion };
}

const CREADA: Evaluacion = {
  id: 77,
  asignacionDocenteId: 40,
  subperiodoAcademicoId: 9,
  nombre: 'Prueba 3',
  fecha: '2026-11-02',
  ponderacion: 30,
};

/** Normaliza el espacio duro de "110 %" y los saltos de línea del template. */
function texto(el: Element | null): string | null {
  return el ? el.textContent!.replace(/ /g, ' ').replace(/\s+/g, ' ').trim() : null;
}

describe('NuevaEvaluacion', () => {
  let http: HttpTestingController;
  let respuestaSalida: Subject<boolean>;
  let preguntar: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    respuestaSalida = new Subject<boolean>();
    preguntar = vi.fn(() => respuestaSalida);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'evaluaciones/nueva', component: NuevaEvaluacion, canDeactivate: [salidaSinGuardarGuard] },
          { path: 'evaluaciones', component: ListaFalsa },
        ]),
        provideLocationMocks(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { personaRolActivo: signal<number | null>(7) } },
        { provide: ConfirmacionSalida, useValue: { preguntar } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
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

  async function abrir(url = '/evaluaciones/nueva?asignacion=40&subperiodo=9') {
    // Antes de crear: con params mal formados, la página vuelve a la lista de inmediato.
    const router = TestBed.inject(Router);
    const navegar = vi.spyOn(router, 'navigate');
    const harness = await RouterTestingHarness.create(url);
    const el = harness.fixture.nativeElement as HTMLElement;
    // En el documento, para poder revisar el foco.
    el.setAttribute('data-prueba', '');
    document.body.appendChild(el);
    harness.detectChanges();
    return { harness, el, router, navegar };
  }

  function periodos(): TestRequest {
    return http.expectOne((r) => r.url === `${URL}/periodos-academicos`);
  }

  /** Responde la oferta y, si llega a pedirlos, los subperiodos y las evaluaciones (para la suma). */
  async function preparar(
    harness: RouterTestingHarness,
    opciones: { asignaciones?: AsignacionDocente[]; subperiodos?: SubperiodoAcademico[]; evaluaciones?: Evaluacion[] } = {},
  ): Promise<void> {
    periodos().flush([PERIODO]);
    http.expectOne((r) => r.url === `${URL}/cursos`).flush(CURSOS);
    http.expectOne(`${URL}/niveles-educativos`).flush(NIVELES);
    http.expectOne((r) => r.url === `${URL}/asignaciones-docente`).flush(opciones.asignaciones ?? [asignacion(40)]);
    http.expectOne(`${URL}/asignaturas`).flush(ASIGNATURAS);
    await asentar(harness);
    for (const req of http.match(`${URL}/periodos-academicos/2/subperiodos`)) req.flush(opciones.subperiodos ?? SUBPERIODOS);
    await asentar(harness);
    for (const req of http.match((r) => r.url === URL_EVALUACIONES && r.method === 'GET')) {
      expect(req.request.params.get('asignacionDocenteId')).toBe('40');
      expect(req.request.params.get('subperiodoAcademicoId')).toBe('9');
      req.flush(opciones.evaluaciones ?? [evaluacion(1, 30), evaluacion(2, 50)]);
    }
    await asentar(harness);
  }

  async function abrirListo(evaluaciones?: Evaluacion[]) {
    const abierto = await abrir();
    await preparar(abierto.harness, { evaluaciones });
    return abierto;
  }

  function escribir(harness: RouterTestingHarness, el: HTMLElement, campo: string, valor: string): void {
    const input = el.querySelector<HTMLInputElement>(`#evaluacion-${campo}`)!;
    input.value = valor;
    input.dispatchEvent(new Event('input'));
    harness.detectChanges();
  }

  function llenar(harness: RouterTestingHarness, el: HTMLElement, nombre = 'Prueba 3', fecha = '2026-11-02', ponderacion = '30') {
    escribir(harness, el, 'nombre', nombre);
    escribir(harness, el, 'fecha', fecha);
    escribir(harness, el, 'ponderacion', ponderacion);
  }

  function guardar(harness: RouterTestingHarness, el: HTMLElement): void {
    el.querySelector<HTMLButtonElement>('button.guardar')!.click();
    harness.detectChanges();
  }

  const errores = (el: HTMLElement) => Array.from(el.querySelectorAll('.error-campo')).map((e) => texto(e));

  function crear(): TestRequest {
    return http.expectOne((r) => r.url === URL_EVALUACIONES && r.method === 'POST');
  }

  it('tiene el título "Nueva evaluación"', async () => {
    const { el } = await abrirListo();
    expect(texto(el.querySelector('h1'))).toBe('Nueva evaluación');
  });

  describe('preparación', () => {
    it('muestra el esqueleto mientras valida la URL y pide la suma', async () => {
      const { harness, el } = await abrir();
      expect(texto(el.querySelector('.preparando'))).toContain('Preparando el formulario…');
      expect(el.querySelector('form')).toBeNull();
      await preparar(harness);
      expect(el.querySelector('form')).not.toBeNull();
    });

    it('en error muestra "No pudimos preparar el formulario" y Reintentar vuelve a pedir', async () => {
      const { harness, el } = await abrir();
      periodos().flush(null, { status: 500, statusText: 'Error' });
      await asentar(harness);
      expect(texto(el.querySelector('app-estado-error h2'))).toBe('No pudimos preparar el formulario');

      el.querySelector<HTMLButtonElement>('.reintentar')!.click();
      await asentar(harness);
      await preparar(harness);
      expect(el.querySelector('app-estado-error')).toBeNull();
      expect(el.querySelector('form')).not.toBeNull();
    });

    it('muestra asignación y subperiodo como texto, y "Cambiar" vuelve a la lista con la selección', async () => {
      const { harness, el, router } = await abrirListo();
      expect(texto(el.querySelector('.seleccion .asignacion'))).toBe('Matemática · 1° Medio A');
      expect(texto(el.querySelector('.seleccion .subperiodo'))).toBe('2do semestre, del 27-07-2026 al 18-12-2026');

      el.querySelector<HTMLButtonElement>('button.cambiar')!.click();
      await asentar(harness);
      expect(router.url).toBe('/evaluaciones?asignacion=40&subperiodo=9');
      expect(preguntar).not.toHaveBeenCalled();
    });

    it.each([
      ['mal formados', '/evaluaciones/nueva?asignacion=abc&subperiodo=9', '/evaluaciones?subperiodo=9'],
      ['sin subperiodo', '/evaluaciones/nueva?asignacion=40', '/evaluaciones?asignacion=40'],
    ])('params %s vuelven a la lista sin pedir nada', async (_caso, url, esperada) => {
      const { harness, router, navegar } = await abrir(url);
      await asentar(harness);
      expect(router.url).toBe(esperada);
      expect(navegar).toHaveBeenCalledWith(['/evaluaciones'], expect.objectContaining({ replaceUrl: true }));
    });

    it.each([
      ['asignación no ofrecida', '/evaluaciones/nueva?asignacion=99&subperiodo=9', {}, '/evaluaciones?subperiodo=9'],
      [
        'asignación NO_VIGENTE',
        '/evaluaciones/nueva?asignacion=40&subperiodo=9',
        { asignaciones: [asignacion(40, 'NO_VIGENTE')] },
        '/evaluaciones?subperiodo=9',
      ],
      ['subperiodo de otro año', '/evaluaciones/nueva?asignacion=40&subperiodo=77', {}, '/evaluaciones?asignacion=40'],
      ['subperiodo CERRADO', '/evaluaciones/nueva?asignacion=40&subperiodo=8', {}, '/evaluaciones?asignacion=40&subperiodo=8'],
    ])('%s vuelve a la lista con replaceUrl, conservando lo válido', async (_caso, url, opciones, esperada) => {
      const { harness, router, navegar } = await abrir(url);
      await preparar(harness, opciones);
      expect(router.url).toBe(esperada);
      expect(navegar).toHaveBeenCalledWith(['/evaluaciones'], expect.objectContaining({ replaceUrl: true }));
    });
  });

  describe('nombre', () => {
    it('el contador cuenta los caracteres y está asociado al campo', async () => {
      const { harness, el } = await abrirListo();
      expect(texto(el.querySelector('.contador'))).toBe('0 de 150 caracteres');

      escribir(harness, el, 'nombre', 'a'.repeat(40));
      expect(texto(el.querySelector('.contador'))).toBe('40 de 150 caracteres');
      expect(el.querySelector('#evaluacion-nombre')!.getAttribute('aria-describedby')).toContain('nombre-contador');
      expect(el.querySelector('label[for="evaluacion-nombre"]')!.textContent!.trim()).toBe('Nombre');
    });

    it('el contador se anuncia solo al quedar 20 o menos', async () => {
      const { harness, el } = await abrirListo();
      escribir(harness, el, 'nombre', 'a'.repeat(129));
      expect(el.querySelector('.contador')!.hasAttribute('aria-live')).toBe(false);

      escribir(harness, el, 'nombre', 'a'.repeat(130));
      expect(el.querySelector('.contador')!.getAttribute('aria-live')).toBe('polite');
    });

    it('sobre 150 no corta el texto, muestra el error y no envía', async () => {
      const { harness, el } = await abrirListo();
      llenar(harness, el, 'a'.repeat(151));
      expect(el.querySelector<HTMLInputElement>('#evaluacion-nombre')!.value).toHaveLength(151);
      expect(texto(el.querySelector('.contador'))).toBe('151 de 150 caracteres');

      guardar(harness, el);
      expect(errores(el)).toEqual(['El nombre no puede superar los 150 caracteres']);
      http.expectNone((r) => r.method === 'POST');
    });

    it('solo espacios cuenta como vacío', async () => {
      const { harness, el } = await abrirListo();
      llenar(harness, el, '   ');
      guardar(harness, el);
      expect(errores(el)).toEqual(['Escribe un nombre']);
      expect(document.activeElement).toBe(el.querySelector('#evaluacion-nombre'));
    });
  });

  describe('fecha', () => {
    it('lleva min, max y la ayuda con el rango del subperiodo, sin valor por defecto', async () => {
      const { el } = await abrirListo();
      const fecha = el.querySelector<HTMLInputElement>('#evaluacion-fecha')!;
      expect(fecha.type).toBe('date');
      expect(fecha.min).toBe('2026-07-27');
      expect(fecha.max).toBe('2026-12-18');
      expect(fecha.value).toBe('');
      expect(texto(el.querySelector('#fecha-ayuda'))).toBe('Entre 27-07-2026 y 18-12-2026');
      expect(fecha.getAttribute('aria-describedby')).toContain('fecha-ayuda');
    });

    it.each(['2026-07-26', '2026-12-19'])('fuera del rango (%s) se rechaza en código', async (valor) => {
      const { harness, el } = await abrirListo();
      llenar(harness, el, 'Prueba', valor);
      guardar(harness, el);
      expect(errores(el)).toEqual(['La fecha debe estar entre 27-07-2026 y 18-12-2026']);
      expect(document.activeElement).toBe(el.querySelector('#evaluacion-fecha'));
      http.expectNone((r) => r.method === 'POST');
    });

    it('los bordes del rango valen', async () => {
      const { harness, el } = await abrirListo();
      llenar(harness, el, 'Prueba', '2026-12-18');
      guardar(harness, el);
      expect(errores(el)).toEqual([]);
      crear().flush(CREADA);
    });
  });

  describe('ponderación', () => {
    it('tiene el sufijo "%" fuera del campo y teclado numérico', async () => {
      const { el } = await abrirListo();
      const campo = el.querySelector<HTMLInputElement>('#evaluacion-ponderacion')!;
      expect(campo.getAttribute('inputmode')).toBe('numeric');
      expect(texto(el.querySelector('.sufijo'))).toBe('%');
      expect(campo.getAttribute('aria-describedby')).toContain('ponderacion-sufijo');
    });

    it.each(['0', '101', '2,5', '2.5', '-3', 'abc'])('"%s" se rechaza', async (valor) => {
      const { harness, el } = await abrirListo();
      llenar(harness, el, 'Prueba', '2026-11-02', valor);
      guardar(harness, el);
      expect(errores(el)).toEqual(['La ponderación debe ser un número entero entre 1 y 100']);
      expect(document.activeElement).toBe(el.querySelector('#evaluacion-ponderacion'));
      http.expectNone((r) => r.method === 'POST');
    });

    it('vacía muestra "Escribe la ponderación"', async () => {
      const { harness, el } = await abrirListo();
      llenar(harness, el, 'Prueba', '2026-11-02', '');
      guardar(harness, el);
      expect(errores(el)).toEqual(['Escribe la ponderación']);
    });

    it('si la suma pasa de 100 avisa sin bloquear y se puede guardar igual', async () => {
      const { harness, el } = await abrirListo([evaluacion(1, 30), evaluacion(2, 50)]);
      const aviso = el.querySelector('.aviso-suma')!;
      expect(aviso.getAttribute('aria-live')).toBe('polite');

      escribir(harness, el, 'ponderacion', '20');
      expect(texto(aviso)).toBe('');

      llenar(harness, el, 'Prueba 3', '2026-11-02', '30');
      expect(texto(aviso)).toBe('Con esta evaluación, la suma del subperiodo queda en 110 %.');
      expect(aviso.className).not.toContain('rojo');

      guardar(harness, el);
      expect(errores(el)).toEqual([]);
      crear().flush(CREADA);
    });
  });

  describe('enviar', () => {
    it('con todo vacío muestra cada mensaje y lleva el foco al primer campo inválido', async () => {
      const { harness, el } = await abrirListo();
      guardar(harness, el);

      expect(errores(el)).toEqual(['Escribe un nombre', 'Elige una fecha', 'Escribe la ponderación']);
      expect(document.activeElement).toBe(el.querySelector('#evaluacion-nombre'));
      expect(el.querySelector('#evaluacion-nombre')!.getAttribute('aria-invalid')).toBe('true');
      http.expectNone((r) => r.method === 'POST');
    });

    it('envía solo los 5 campos del contrato, con el nombre recortado', async () => {
      const { harness, el } = await abrirListo();
      llenar(harness, el, '  Prueba 3  ', '2026-11-02', ' 30 ');
      guardar(harness, el);

      const req = crear();
      expect(req.request.body).toEqual({
        asignacionDocenteId: 40,
        subperiodoAcademicoId: 9,
        nombre: 'Prueba 3',
        fecha: '2026-11-02',
        ponderacion: 30,
      });
      req.flush(CREADA);
    });

    it('mientras guarda, "Guardar" queda deshabilitado con "Guardando…" y no duplica', async () => {
      const { harness, el } = await abrirListo();
      llenar(harness, el);
      guardar(harness, el);

      const boton = el.querySelector<HTMLButtonElement>('button.guardar')!;
      expect(boton.disabled).toBe(true);
      expect(texto(boton)).toBe('Guardando…');
      el.querySelector('form')!.dispatchEvent(new Event('submit'));
      harness.detectChanges();
      crear().flush(CREADA);
    });

    it('al guardar bien vuelve a la lista con "Evaluación guardada" y sin preguntar', async () => {
      const { harness, el, router, navegar } = await abrirListo();
      llenar(harness, el);
      guardar(harness, el);
      crear().flush(CREADA);
      await asentar(harness);

      expect(router.url).toBe('/evaluaciones?asignacion=40&subperiodo=9');
      expect(navegar).toHaveBeenCalledWith(
        ['/evaluaciones'],
        expect.objectContaining({ state: { aviso: 'Evaluación guardada' } }),
      );
      expect(preguntar).not.toHaveBeenCalled();
    });

    it.each([
      [422, { mensaje: 'El subperiodo está cerrado' }, 'El subperiodo está cerrado'],
      [403, null, null],
      [500, null, null],
    ])('un %i muestra el error sobre los botones y conserva lo escrito', async (status, cuerpo, esperado) => {
      const { harness, el } = await abrirListo();
      llenar(harness, el);
      guardar(harness, el);
      crear().flush(cuerpo, { status, statusText: 'Error' });
      harness.detectChanges();

      const error = el.querySelector('[role="alert"] .error-guardar');
      expect(error).not.toBeNull();
      if (esperado) expect(texto(error)).toBe(esperado);
      expect(el.querySelector<HTMLInputElement>('#evaluacion-nombre')!.value).toBe('Prueba 3');
      expect(el.querySelector<HTMLInputElement>('#evaluacion-fecha')!.value).toBe('2026-11-02');
      expect(el.querySelector<HTMLInputElement>('#evaluacion-ponderacion')!.value).toBe('30');
      expect(el.querySelector<HTMLButtonElement>('button.guardar')!.disabled).toBe(false);
    });
  });

  describe('salir sin guardar', () => {
    it('sin cambios, Cancelar vuelve a la lista sin preguntar', async () => {
      const { harness, el, router } = await abrirListo();
      el.querySelector<HTMLButtonElement>('button.cancelar')!.click();
      await asentar(harness);

      expect(router.url).toBe('/evaluaciones?asignacion=40&subperiodo=9');
      expect(preguntar).not.toHaveBeenCalled();
    });

    it('con cambios, Cancelar pregunta y "Seguir editando" se queda', async () => {
      const { harness, el, router } = await abrirListo();
      escribir(harness, el, 'nombre', 'Algo');
      el.querySelector<HTMLButtonElement>('button.cancelar')!.click();
      await asentar(harness);
      expect(preguntar).toHaveBeenCalledTimes(1);

      respuestaSalida.next(false);
      respuestaSalida.complete();
      await asentar(harness);
      expect(router.url).toBe('/evaluaciones/nueva?asignacion=40&subperiodo=9');
    });

    it('con cambios, recargar o cerrar la pestaña activa el aviso nativo; sin cambios no', async () => {
      const { harness, el } = await abrirListo();
      const sinCambios = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(sinCambios);
      expect(sinCambios.defaultPrevented).toBe(false);

      escribir(harness, el, 'ponderacion', '30');
      const conCambios = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(conCambios);
      expect(conCambios.defaultPrevented).toBe(true);
    });
  });
});
