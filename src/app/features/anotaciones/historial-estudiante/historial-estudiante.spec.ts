import { provideLocationMocks } from '@angular/common/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, input, output, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { filter, firstValueFrom, last, of, take } from 'rxjs';
import { vi } from 'vitest';
import { CursoConNombre } from '../../../core/academico/academico.models';
import { Anotacion } from '../../../core/anotaciones/anotaciones.models';
import { Pantalla } from '../../../core/layout/pantalla';
import { NombrePersona } from '../../../core/personas/personas.models';
import { PersonasService } from '../../../core/personas/personas.service';
import { CorreccionEleccion, ElegirEstudiante } from '../elegir-estudiante/elegir-estudiante';
import { HistorialEstudiante } from './historial-estudiante';

/** Reemplaza al selector real: sus pruebas están en elegir-estudiante.spec.ts. */
@Component({ selector: 'app-elegir-estudiante', template: '<p class="selector-falso">selector</p>' })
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

const CURSO: CursoConNombre = { id: 10, nombre: '1° Medio A', periodoAcademicoId: 2 };

function nombre(personaId: number, nombreCompleto: string): NombrePersona {
  const [nombres, apellidos] = nombreCompleto.split(' ');
  return { personaId, nombres, apellidos, nombreCompleto, nombreLista: `${apellidos}, ${nombres}` };
}

function anotacion(id: number, cambios: Partial<Anotacion> = {}): Anotacion {
  return {
    id,
    estudianteId: 30,
    autorPersonaRolId: 4,
    categoria: 'NEGATIVA',
    gravedad: 'LEVE',
    descripcion: `Descripción ${id}`,
    fechaCreacion: '2026-12-17T10:30:00',
    estado: 'VIGENTE',
    motivoAnulacion: null,
    ...cambios,
  };
}

describe('HistorialEstudiante', () => {
  let http: HttpTestingController;
  const esEscritorio = signal(true);

  beforeEach(() => {
    esEscritorio.set(true);
    ElegirEstudianteFalso.ultimo = null;
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'anotaciones/estudiantes', component: HistorialEstudiante }]),
        provideLocationMocks(),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: PersonasService,
          useValue: {
            porPersonaId: vi.fn((id: number) => of(nombre(id, 'Ana Pérez'))),
            porPersonaRolId: vi.fn(() => of(nombre(4, 'Luis Soto'))),
            porEstudianteId: vi.fn(() => of(nombre(12, 'Sofía Rojas'))),
          },
        },
        { provide: Pantalla, useValue: { esEscritorio: esEscritorio.asReadonly() } },
      ],
    });
    TestBed.overrideComponent(HistorialEstudiante, {
      remove: { imports: [ElegirEstudiante] },
      add: { imports: [ElegirEstudianteFalso] },
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function abrir(url = '/anotaciones/estudiantes') {
    const harness = await RouterTestingHarness.create(url);
    const el = harness.fixture.nativeElement as HTMLElement;
    return { harness, el, router: TestBed.inject(Router) };
  }

  function navegaciones(cantidad = 1): Promise<unknown> {
    return firstValueFrom(
      TestBed.inject(Router).events.pipe(
        filter((e) => e instanceof NavigationEnd),
        take(cantidad),
        last(),
      ),
    );
  }

  async function tras(harness: RouterTestingHarness, accion: () => void): Promise<void> {
    const fin = navegaciones();
    accion();
    await fin;
    harness.detectChanges();
  }

  function historial(estudianteId = 30): TestRequest {
    return http.expectOne(`/api/anotaciones/anotaciones/estudiante/${estudianteId}`);
  }

  async function responder(
    harness: RouterTestingHarness,
    req: TestRequest,
    cuerpo: Anotacion | Anotacion[] | null,
    opciones: { status?: number; statusText?: string } = {},
  ) {
    req.flush(cuerpo, opciones);
    harness.detectChanges();
    await new Promise((r) => setTimeout(r));
    harness.detectChanges();
  }

  it('tiene el título "Historial de anotaciones"', async () => {
    const { el } = await abrir();
    expect(el.querySelector('h1')!.textContent!.trim()).toBe('Historial de anotaciones');
  });

  describe('URL', () => {
    it('pasa curso y estudiante al selector', async () => {
      await abrir('/anotaciones/estudiantes?curso=10&estudiante=30');
      expect(ElegirEstudianteFalso.ultimo!.cursoId()).toBe(10);
      expect(ElegirEstudianteFalso.ultimo!.estudianteId()).toBe(30);
      historial().flush([]);
    });

    it('params mal formados se corrigen con replaceUrl', async () => {
      const router = TestBed.inject(Router);
      const navegar = vi.spyOn(router, 'navigate');
      const fin = navegaciones(2);
      await RouterTestingHarness.create('/anotaciones/estudiantes?curso=abc&estudiante=30');
      await fin;

      expect(router.url).toBe('/anotaciones/estudiantes');
      expect(navegar).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: {}, replaceUrl: true }));
    });

    it('lo que corrige el selector (curso no ofrecido, estudiante sin matrícula) se reescribe con replaceUrl', async () => {
      const { harness, router } = await abrir('/anotaciones/estudiantes?curso=10&estudiante=99&anotacion=5');
      historial(99).flush([]);
      http.match(() => true).forEach((r) => r.flush(anotacion(5)));
      const navegar = vi.spyOn(router, 'navigate');

      await tras(harness, () => ElegirEstudianteFalso.ultimo!.corregir.emit({ cursoId: 10, estudianteId: null }));
      expect(router.url).toBe('/anotaciones/estudiantes?curso=10');
      expect(navegar).toHaveBeenCalledWith([], expect.objectContaining({ replaceUrl: true }));
    });

    it('cambiar de curso deja solo el curso; elegir estudiante lo agrega', async () => {
      const { harness, router } = await abrir('/anotaciones/estudiantes?curso=10');

      await tras(harness, () => ElegirEstudianteFalso.ultimo!.cambiarCurso.emit(11));
      expect(router.url).toBe('/anotaciones/estudiantes?curso=11');

      await tras(harness, () => ElegirEstudianteFalso.ultimo!.elegir.emit(31));
      expect(router.url).toBe('/anotaciones/estudiantes?curso=11&estudiante=31');
      historial(31).flush([]);
    });
  });

  describe('historial', () => {
    it('en escritorio, sin estudiante, invita a elegir uno', async () => {
      const { el } = await abrir('/anotaciones/estudiantes?curso=10');
      expect(el.querySelector('.sin-estudiante')!.textContent!.trim()).toBe('Elige un estudiante para ver su historial');
    });

    it('muestra el esqueleto mientras carga', async () => {
      const { el } = await abrir('/anotaciones/estudiantes?curso=10&estudiante=30');
      expect(el.querySelector('.historial-cargando')!.textContent).toContain('Cargando historial…');
      historial().flush([]);
    });

    it('ordena por fecha descendente y muestra las anuladas', async () => {
      const { harness, el } = await abrir('/anotaciones/estudiantes?curso=10&estudiante=30');
      await responder(harness, historial(), [
        anotacion(1, { fechaCreacion: '2026-03-10T08:00:00' }),
        anotacion(2, { fechaCreacion: '2026-11-02T09:00:00', estado: 'ANULADA', motivoAnulacion: 'Error' }),
        anotacion(3, { fechaCreacion: '2026-06-15T12:00:00', categoria: 'POSITIVA', gravedad: null }),
      ]);

      const ids = Array.from(el.querySelectorAll('button.anotacion')).map((b) => b.getAttribute('data-anotacion'));
      expect(ids).toEqual(['2', '3', '1']);
      const primera = el.querySelector('[data-anotacion="2"]')!;
      expect(primera.querySelector('.etiqueta-anulada')!.textContent!.trim()).toBe('Anulada');
      expect(primera.querySelector('.fecha')!.textContent!.trim()).toBe('02-11-2026 09:00');
      expect(primera.querySelector('.autor')!.textContent).toContain('Luis Soto');
      expect(primera.querySelector('.descripcion')!.textContent!.trim()).toBe('Descripción 2');
    });

    it('vacío: "Este estudiante no tiene anotaciones" con Nueva anotación', async () => {
      const { harness, el } = await abrir('/anotaciones/estudiantes?curso=10&estudiante=30');
      await responder(harness, historial(), []);

      expect(el.querySelector('app-estado-vacio h2')!.textContent!.trim()).toBe('Este estudiante no tiene anotaciones');
      expect(el.querySelector('app-estado-vacio .mensaje')!.textContent!.trim()).toBe('Cuando registres una, aparecerá aquí.');
      const enlace = el.querySelector<HTMLAnchorElement>('.nueva-vacio')!;
      expect(enlace.getAttribute('href')).toBe('/anotaciones/nueva?curso=10&estudiante=30');
    });

    it('error: "No pudimos cargar el historial" y Reintentar vuelve a pedir', async () => {
      const { harness, el } = await abrir('/anotaciones/estudiantes?curso=10&estudiante=30');
      await responder(harness, historial(), null, { status: 500, statusText: 'Error' });
      expect(el.querySelector('app-estado-error h2')!.textContent!.trim()).toBe('No pudimos cargar el historial');

      el.querySelector<HTMLButtonElement>('.reintentar')!.click();
      harness.detectChanges();
      await responder(harness, historial(), [anotacion(1)]);
      expect(el.querySelectorAll('button.anotacion')).toHaveLength(1);
    });

    it('el encabezado muestra estudiante, curso y Nueva anotación con curso y estudiante', async () => {
      const { harness, el } = await abrir('/anotaciones/estudiantes?curso=10&estudiante=30');
      ElegirEstudianteFalso.ultimo!.cursoElegido.emit(CURSO);
      await responder(harness, historial(), []);

      expect(el.querySelector('#historial-titulo')!.textContent).toContain('Sofía Rojas');
      expect(el.querySelector('.encabezado .curso')!.textContent!.trim()).toBe('1° Medio A');
      expect(el.querySelector<HTMLAnchorElement>('.encabezado .nueva')!.getAttribute('href')).toBe(
        '/anotaciones/nueva?curso=10&estudiante=30',
      );
    });
  });

  describe('aviso al volver', () => {
    it('muestra "Anotación guardada" en una región aria-live si la navegación lo trae', async () => {
      const harness = await RouterTestingHarness.create();
      const router = TestBed.inject(Router);
      await router.navigate(['/anotaciones/estudiantes'], {
        queryParams: { curso: 10, estudiante: 30 },
        state: { aviso: 'Anotación guardada' },
      });
      harness.detectChanges();
      await new Promise((r) => setTimeout(r));
      harness.detectChanges();

      const el = harness.fixture.nativeElement as HTMLElement;
      expect(el.querySelector('[role="status"] .aviso')!.textContent!.trim()).toBe('Anotación guardada');
      historial().flush([]);
    });

    it('sin aviso en la navegación no muestra nada', async () => {
      const { el } = await abrir('/anotaciones/estudiantes?curso=10&estudiante=30');
      expect(el.querySelector('.aviso')).toBeNull();
      historial().flush([]);
    });
  });

  describe('móvil', () => {
    beforeEach(() => esEscritorio.set(false));

    it('sin estudiante se ve el selector', async () => {
      const { el } = await abrir('/anotaciones/estudiantes?curso=10');
      expect(el.querySelector<HTMLElement>('section.selector')!.hidden).toBe(false);
      expect(el.querySelector('.sin-estudiante')).toBeNull();
    });

    it('con estudiante oculta el selector y "Cambiar estudiante" quita el estudiante de la URL', async () => {
      const { harness, el, router } = await abrir('/anotaciones/estudiantes?curso=10&estudiante=30');
      await responder(harness, historial(), []);
      expect(el.querySelector<HTMLElement>('section.selector')!.hidden).toBe(true);

      await tras(harness, () => el.querySelector<HTMLButtonElement>('.cambiar-estudiante')!.click());
      expect(router.url).toBe('/anotaciones/estudiantes?curso=10');
    });
  });

  describe('panel de detalle', () => {
    it('se abre desde un ítem con la anotación de la lista (sin pedirla)', async () => {
      const { harness, el, router } = await abrir('/anotaciones/estudiantes?curso=10&estudiante=30');
      await responder(harness, historial(), [anotacion(1), anotacion(2)]);

      await tras(harness, () => el.querySelector<HTMLButtonElement>('[data-anotacion="2"]')!.click());
      expect(router.url).toBe('/anotaciones/estudiantes?curso=10&estudiante=30&anotacion=2');
      http.expectNone('/api/anotaciones/anotaciones/2');
      expect(document.querySelector('.cdk-overlay-container [role="dialog"] .descripcion')!.textContent!.trim()).toBe(
        'Descripción 2',
      );

      await tras(harness, () => document.querySelector<HTMLButtonElement>('.cdk-overlay-container .cerrar')!.click());
      expect(router.url).toBe('/anotaciones/estudiantes?curso=10&estudiante=30');
    });

    it('se abre desde la URL y pide la anotación por id', async () => {
      const { harness } = await abrir('/anotaciones/estudiantes?curso=10&estudiante=30&anotacion=7');
      await responder(harness, historial(), [anotacion(1)]);
      const req = http.expectOne('/api/anotaciones/anotaciones/7');
      await responder(harness, req, anotacion(7));
      expect(document.querySelector('.cdk-overlay-container [role="dialog"] .descripcion')!.textContent!.trim()).toBe(
        'Descripción 7',
      );
      await tras(harness, () => document.querySelector<HTMLButtonElement>('.cdk-overlay-container .cerrar')!.click());
    });
  });
});
