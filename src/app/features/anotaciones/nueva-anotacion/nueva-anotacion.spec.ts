import { provideLocationMocks } from '@angular/common/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, input, output, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { filter, firstValueFrom, of, Subject } from 'rxjs';
import { vi } from 'vitest';
import { CursoConNombre } from '../../../core/academico/academico.models';
import { Anotacion } from '../../../core/anotaciones/anotaciones.models';
import { AuthService } from '../../../core/auth/sesion/auth.service';
import { salidaSinGuardarGuard } from '../../../core/navegacion/salida-sin-guardar.guard';
import { NombrePersona } from '../../../core/personas/personas.models';
import { PersonasService } from '../../../core/personas/personas.service';
import { ConfirmacionSalida } from '../../../shared/confirmar-salida/confirmar-salida';
import { CorreccionEleccion, ElegirEstudiante } from '../elegir-estudiante/elegir-estudiante';
import { NuevaAnotacion } from './nueva-anotacion';

/** Reemplaza al selector real: sus pruebas están en elegir-estudiante.spec.ts. */
@Component({
  selector: 'app-elegir-estudiante',
  template: '<label for="curso-falso">Curso</label><select id="curso-falso" class="curso-falso"></select>',
})
class ElegirEstudianteFalso {
  static ultimo: ElegirEstudianteFalso | null = null;
  readonly cursoId = input<number | null>(null);
  readonly estudianteId = input<number | null>(null);
  readonly cambiarCurso = output<number | null>();
  readonly elegir = output<number>();
  readonly corregir = output<CorreccionEleccion>();
  readonly cursoElegido = output<CursoConNombre | null>();

  constructor() {
    ElegirEstudianteFalso.ultimo = this;
  }
}

@Component({ template: '<p>historial</p>' })
class HistorialFalso {}

const URL_CREAR = '/api/anotaciones/anotaciones';
const CURSO: CursoConNombre = { id: 10, nombre: '1° Medio A', periodoAcademicoId: 2 };

const CREADA: Anotacion = {
  id: 50,
  estudianteId: 30,
  autorPersonaRolId: 4,
  categoria: 'POSITIVA',
  gravedad: null,
  descripcion: 'Ayudó a un compañero.',
  fechaCreacion: '2026-12-19T10:00:00',
  estado: 'VIGENTE',
  motivoAnulacion: null,
};

function nombre(personaId: number, nombreCompleto: string): NombrePersona {
  const [nombres, apellidos] = nombreCompleto.split(' ');
  return { personaId, nombres, apellidos, nombreCompleto, nombreLista: `${apellidos}, ${nombres}` };
}

describe('NuevaAnotacion', () => {
  let http: HttpTestingController;
  let respuestaSalida: Subject<boolean>;
  let preguntar: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    ElegirEstudianteFalso.ultimo = null;
    respuestaSalida = new Subject<boolean>();
    preguntar = vi.fn(() => respuestaSalida);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'anotaciones/nueva', component: NuevaAnotacion, canDeactivate: [salidaSinGuardarGuard] },
          { path: 'anotaciones/estudiantes', component: HistorialFalso },
        ]),
        provideLocationMocks(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { personaRolActivo: signal(4) } },
        { provide: PersonasService, useValue: { porEstudianteId: vi.fn(() => of(nombre(12, 'Sofía Rojas'))) } },
        { provide: ConfirmacionSalida, useValue: { preguntar } },
      ],
    });
    TestBed.overrideComponent(NuevaAnotacion, {
      remove: { imports: [ElegirEstudiante] },
      add: { imports: [ElegirEstudianteFalso] },
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    document.body.querySelectorAll('[data-prueba]').forEach((n) => n.remove());
  });

  async function abrir(url = '/anotaciones/nueva?curso=10&estudiante=30') {
    const harness = await RouterTestingHarness.create(url);
    const el = harness.fixture.nativeElement as HTMLElement;
    // En el documento, para poder revisar el foco.
    el.setAttribute('data-prueba', '');
    document.body.appendChild(el);
    harness.detectChanges();
    return { harness, el, router: TestBed.inject(Router) };
  }

  const ETIQUETAS: Record<string, string> = {
    POSITIVA: 'Positiva',
    NEGATIVA: 'Negativa',
    ACADEMICA: 'Académica',
    LEVE: 'Leve',
    GRAVE: 'Grave',
    GRAVISIMA: 'Gravísima',
  };

  /** El valor del radio lo guarda el control de Angular, no el DOM: se busca por el texto de su opción. */
  function radio(el: HTMLElement, nombre: string, valor: string): HTMLInputElement {
    const opcion = Array.from(el.querySelectorAll('label.opcion')).find(
      (l) => l.textContent!.trim() === ETIQUETAS[valor] && l.querySelector(`input[name="${nombre}"]`),
    )!;
    return opcion.querySelector('input')!;
  }

  function elegirRadio(harness: RouterTestingHarness, el: HTMLElement, nombre: string, valor: string): void {
    radio(el, nombre, valor).click();
    harness.detectChanges();
  }

  function escribir(harness: RouterTestingHarness, el: HTMLElement, texto: string): void {
    const area = el.querySelector<HTMLTextAreaElement>('textarea')!;
    area.value = texto;
    area.dispatchEvent(new Event('input'));
    harness.detectChanges();
  }

  function guardar(harness: RouterTestingHarness, el: HTMLElement): void {
    el.querySelector<HTMLButtonElement>('button.guardar')!.click();
    harness.detectChanges();
  }

  const texto = (el: HTMLElement, selector: string) => el.querySelector(selector)?.textContent?.trim() ?? null;
  const errores = (el: HTMLElement) => Array.from(el.querySelectorAll('.error-campo')).map((e) => e.textContent!.trim());

  function crear(): TestRequest {
    return http.expectOne((r) => r.url === URL_CREAR && r.method === 'POST');
  }

  it('tiene el título "Nueva anotación"', async () => {
    const { el } = await abrir();
    expect(texto(el, 'h1')).toBe('Nueva anotación');
  });

  describe('estudiante', () => {
    it('llega preelegido por URL: nombre, curso y "Cambiar"; el selector queda oculto', async () => {
      const { harness, el } = await abrir();
      ElegirEstudianteFalso.ultimo!.cursoElegido.emit(CURSO);
      harness.detectChanges();

      expect(texto(el, '.elegido .estudiante')).toContain('Sofía Rojas');
      expect(texto(el, '.elegido .curso')).toBe('1° Medio A');
      expect(el.querySelector<HTMLElement>('app-elegir-estudiante')!.parentElement!.hidden).toBe(true);
      expect(ElegirEstudianteFalso.ultimo!.estudianteId()).toBe(30);
    });

    it('"Cambiar" muestra el selector y lleva el foco a él', async () => {
      const { harness, el } = await abrir();
      el.querySelector<HTMLButtonElement>('.cambiar')!.click();
      harness.detectChanges();
      await new Promise((r) => setTimeout(r));

      expect(el.querySelector('.elegido')).toBeNull();
      expect(el.querySelector<HTMLElement>('app-elegir-estudiante')!.parentElement!.hidden).toBe(false);
      expect(document.activeElement).toBe(el.querySelector('.curso-falso'));
    });

    it('elegir con el selector pone el estudiante en la URL con replaceUrl', async () => {
      const { harness, router } = await abrir('/anotaciones/nueva?curso=10');
      const navegar = vi.spyOn(router, 'navigate');
      const fin = firstValueFrom(router.events.pipe(filter((e) => e instanceof NavigationEnd)));
      ElegirEstudianteFalso.ultimo!.elegir.emit(31);
      await fin;
      harness.detectChanges();

      expect(router.url).toBe('/anotaciones/nueva?curso=10&estudiante=31');
      expect(navegar).toHaveBeenCalledWith([], expect.objectContaining({ replaceUrl: true }));
    });
  });

  describe('gravedad', () => {
    it('solo aparece con Negativa', async () => {
      const { harness, el } = await abrir();
      expect(el.querySelector('.gravedad-campo')).toBeNull();

      elegirRadio(harness, el, 'categoria', 'NEGATIVA');
      const opciones = Array.from(el.querySelectorAll('.gravedad-campo .opcion')).map((o) => o.textContent!.trim());
      expect(opciones).toEqual(['Leve', 'Grave', 'Gravísima']);

      elegirRadio(harness, el, 'categoria', 'ACADEMICA');
      expect(el.querySelector('.gravedad-campo')).toBeNull();
    });

    it('con Negativa es obligatoria', async () => {
      const { harness, el } = await abrir();
      elegirRadio(harness, el, 'categoria', 'NEGATIVA');
      escribir(harness, el, 'Llegó tarde.');
      guardar(harness, el);

      expect(errores(el)).toEqual(['Elige la gravedad']);
      expect(document.activeElement).toBe(el.querySelector('input[name="gravedad"]'));
    });

    it('al cambiar de categoría se limpia y se envía null', async () => {
      const { harness, el } = await abrir();
      elegirRadio(harness, el, 'categoria', 'NEGATIVA');
      elegirRadio(harness, el, 'gravedad', 'GRAVE');
      elegirRadio(harness, el, 'categoria', 'POSITIVA');
      elegirRadio(harness, el, 'categoria', 'NEGATIVA');
      expect(el.querySelector<HTMLInputElement>('input[name="gravedad"]:checked')).toBeNull();

      elegirRadio(harness, el, 'categoria', 'POSITIVA');
      escribir(harness, el, 'Ayudó a un compañero.');
      guardar(harness, el);
      const req = crear();
      expect(req.request.body).toEqual({
        estudianteId: 30,
        autorPersonaRolId: 4,
        categoria: 'POSITIVA',
        gravedad: null,
        descripcion: 'Ayudó a un compañero.',
      });
      req.flush(CREADA);
    });
  });

  describe('descripción', () => {
    it('el contador cuenta los caracteres y está asociado al campo', async () => {
      const { harness, el } = await abrir();
      expect(texto(el, '.contador')).toBe('0 de 1000 caracteres');

      escribir(harness, el, 'a'.repeat(320));
      expect(texto(el, '.contador')).toBe('320 de 1000 caracteres');
      const area = el.querySelector('textarea')!;
      expect(area.getAttribute('aria-describedby')).toContain(el.querySelector('.contador')!.id);
    });

    it('el contador se anuncia solo al quedar 100 o menos', async () => {
      const { harness, el } = await abrir();
      escribir(harness, el, 'a'.repeat(899));
      expect(el.querySelector('.contador')!.hasAttribute('aria-live')).toBe(false);

      escribir(harness, el, 'a'.repeat(900));
      expect(el.querySelector('.contador')!.getAttribute('aria-live')).toBe('polite');
    });

    it('sobre 1000 no corta el texto, muestra el error y no envía', async () => {
      const { harness, el } = await abrir();
      elegirRadio(harness, el, 'categoria', 'POSITIVA');
      escribir(harness, el, 'a'.repeat(1001));
      expect(el.querySelector('textarea')!.value).toHaveLength(1001);
      expect(texto(el, '.contador')).toBe('1001 de 1000 caracteres');

      guardar(harness, el);
      expect(errores(el)).toEqual(['La descripción no puede superar los 1000 caracteres']);
      http.expectNone(URL_CREAR);
    });

    it('solo espacios cuenta como vacía', async () => {
      const { harness, el } = await abrir();
      elegirRadio(harness, el, 'categoria', 'POSITIVA');
      escribir(harness, el, '    ');
      guardar(harness, el);
      expect(errores(el)).toEqual(['Escribe una descripción']);
      expect(document.activeElement).toBe(el.querySelector('textarea'));
    });
  });

  describe('enviar', () => {
    it('con todo vacío muestra cada mensaje y lleva el foco al primer campo inválido', async () => {
      const { harness, el } = await abrir('/anotaciones/nueva');
      guardar(harness, el);

      expect(errores(el)).toEqual(['Elige un estudiante', 'Elige una categoría', 'Escribe una descripción']);
      expect(document.activeElement).toBe(el.querySelector('.curso-falso'));
      http.expectNone(URL_CREAR);
    });

    it('sin categoría, el foco va a la primera opción de categoría', async () => {
      const { harness, el } = await abrir();
      escribir(harness, el, 'Texto');
      guardar(harness, el);
      expect(errores(el)).toEqual(['Elige una categoría']);
      expect(document.activeElement).toBe(el.querySelector('input[name="categoria"]'));
    });

    it('mientras guarda, "Guardar" queda deshabilitado con "Guardando…" y no duplica', async () => {
      const { harness, el } = await abrir();
      elegirRadio(harness, el, 'categoria', 'POSITIVA');
      escribir(harness, el, 'Ayudó.');
      guardar(harness, el);

      const boton = el.querySelector<HTMLButtonElement>('button.guardar')!;
      expect(boton.disabled).toBe(true);
      expect(boton.textContent!.trim()).toBe('Guardando…');
      el.querySelector('form')!.dispatchEvent(new Event('submit'));
      harness.detectChanges();
      crear().flush(CREADA);
    });

    it('al guardar bien vuelve al historial con "Anotación guardada" y sin preguntar', async () => {
      const { harness, el, router } = await abrir();
      elegirRadio(harness, el, 'categoria', 'POSITIVA');
      escribir(harness, el, '  Ayudó.  ');
      guardar(harness, el);

      const navegar = vi.spyOn(router, 'navigate');
      const fin = firstValueFrom(router.events.pipe(filter((e) => e instanceof NavigationEnd)));
      const req = crear();
      expect(req.request.body.descripcion).toBe('Ayudó.');
      req.flush(CREADA);
      await fin;

      expect(router.url).toBe('/anotaciones/estudiantes?curso=10&estudiante=30');
      expect(navegar).toHaveBeenCalledWith(
        ['/anotaciones/estudiantes'],
        expect.objectContaining({ state: { aviso: 'Anotación guardada' } }),
      );
      expect(preguntar).not.toHaveBeenCalled();
    });

    it.each([
      [422, { mensaje: 'El estudiante no tiene matrícula activa' }, 'El estudiante no tiene matrícula activa'],
      [403, null, null],
    ])('un %i muestra el error sobre los botones y conserva lo escrito', async (status, cuerpo, esperado) => {
      const { harness, el } = await abrir();
      elegirRadio(harness, el, 'categoria', 'POSITIVA');
      escribir(harness, el, 'Ayudó.');
      guardar(harness, el);
      crear().flush(cuerpo, { status, statusText: 'Error' });
      harness.detectChanges();

      const error = el.querySelector('[role="alert"] .error-guardar')!;
      expect(error).not.toBeNull();
      if (esperado) expect(error.textContent!.trim()).toBe(esperado);
      expect(el.querySelector('textarea')!.value).toBe('Ayudó.');
      expect(radio(el, 'categoria', 'POSITIVA').checked).toBe(true);
      expect(el.querySelector<HTMLButtonElement>('button.guardar')!.disabled).toBe(false);
    });
  });

  describe('salir sin guardar', () => {
    it('sin cambios, Cancelar vuelve al historial del estudiante sin preguntar', async () => {
      const { harness, el, router } = await abrir();
      const fin = firstValueFrom(router.events.pipe(filter((e) => e instanceof NavigationEnd)));
      el.querySelector<HTMLButtonElement>('button.cancelar')!.click();
      await fin;
      harness.detectChanges();

      expect(router.url).toBe('/anotaciones/estudiantes?curso=10&estudiante=30');
      expect(preguntar).not.toHaveBeenCalled();
    });

    it('con cambios, Cancelar pregunta y "Seguir editando" se queda', async () => {
      const { harness, el, router } = await abrir();
      escribir(harness, el, 'Algo');
      el.querySelector<HTMLButtonElement>('button.cancelar')!.click();
      await new Promise((r) => setTimeout(r));
      expect(preguntar).toHaveBeenCalledTimes(1);

      respuestaSalida.next(false);
      respuestaSalida.complete();
      await new Promise((r) => setTimeout(r));
      expect(router.url).toBe('/anotaciones/nueva?curso=10&estudiante=30');
    });
  });
});
