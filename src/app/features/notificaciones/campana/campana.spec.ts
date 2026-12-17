import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Pantalla } from '../../../core/layout/pantalla';
import { EstadoCargaNotificaciones, Notificacion } from '../../../core/notificaciones/notificaciones.models';
import { NotificacionesService } from '../../../core/notificaciones/notificaciones.service';
import { Campana } from './campana';

@Component({
  imports: [Campana],
  template: '<button type="button" class="otro-control">Otro</button><app-campana />',
})
class ConCampana {}

@Component({ template: '' })
class Vacio {}

function notificacion(id: number, estado: Notificacion['estado'] = 'ENVIADA'): Notificacion {
  return {
    id,
    destinatarioPersonaId: 7,
    tipoEvento: 'NOTA_REGISTRADA',
    contenido: `Notificación ${id}`,
    estado,
    fechaCreacion: `2026-12-${String(id).padStart(2, '0')}T10:00:00Z`,
    fechaLectura: null,
  };
}

/** Doble del servicio con la misma forma de señales; `marcarLeida` cambia la fila como el real. */
function crearServicioFalso() {
  const notificaciones = signal<Notificacion[]>([]);
  const ordenadas = computed(() => [...notificaciones()].sort((a, b) => b.id - a.id));
  return {
    notificaciones: ordenadas,
    lista: notificaciones,
    estado: signal<EstadoCargaNotificaciones>('inicial'),
    error: signal<unknown>(null),
    sinLeer: computed(() => notificaciones().filter((n) => n.estado === 'ENVIADA').length),
    recientes: computed(() => ordenadas().slice(0, 5)),
    erroresMarcado: signal<ReadonlyMap<number, unknown>>(new Map()),
    cargar: vi.fn(),
    marcarLeida: vi.fn((id: number) =>
      notificaciones.update((l) => l.map((n) => (n.id === id ? { ...n, estado: 'LEIDA' as const } : n))),
    ),
  };
}

describe('Campana', () => {
  const esEscritorio = signal(true);
  let servicio: ReturnType<typeof crearServicioFalso>;

  beforeEach(() => {
    esEscritorio.set(true);
    servicio = crearServicioFalso();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', component: ConCampana },
          { path: 'notificaciones', component: Vacio },
        ]),
        { provide: Pantalla, useValue: { esEscritorio: esEscritorio.asReadonly() } },
        { provide: NotificacionesService, useValue: servicio },
      ],
    });
  });

  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach((c) => (c.innerHTML = ''));
  });

  function sinLeer(n: number): void {
    servicio.lista.set(Array.from({ length: n }, (_, i) => notificacion(i + 1)));
  }

  function listo(lista: Notificacion[]): void {
    servicio.lista.set(lista);
    servicio.estado.set('listo');
  }

  async function crear() {
    const harness = await RouterTestingHarness.create('/');
    const el = harness.fixture.nativeElement as HTMLElement;
    const estable = async () => {
      harness.detectChanges();
      await harness.fixture.whenStable();
    };
    return {
      harness,
      el,
      estable,
      campana: () => el.querySelector<HTMLElement>('.campana')!,
      contador: () => el.querySelector('.contador'),
      panel: () => document.querySelector<HTMLElement>('#panel-notificaciones'),
    };
  }

  it('carga la lista al aparecer si aún no está cargada', async () => {
    await crear();
    expect(servicio.cargar).toHaveBeenCalledTimes(1);
  });

  it('no vuelve a cargar si la lista ya existe', async () => {
    servicio.estado.set('listo');
    await crear();
    expect(servicio.cargar).not.toHaveBeenCalled();
  });

  describe('contador', () => {
    it('muestra el número de no leídas', async () => {
      sinLeer(3);
      const { contador } = await crear();
      expect(contador()!.textContent!.trim()).toBe('3');
      expect(contador()!.getAttribute('aria-hidden')).toBe('true');
    });

    it('muestra 99 tal cual y "99+" desde 100', async () => {
      sinLeer(99);
      const { harness, contador } = await crear();
      expect(contador()!.textContent!.trim()).toBe('99');
      sinLeer(100);
      harness.detectChanges();
      expect(contador()!.textContent!.trim()).toBe('99+');
    });

    it('se oculta en 0', async () => {
      const { harness, contador } = await crear();
      expect(contador()).toBeNull();
      sinLeer(1);
      harness.detectChanges();
      expect(contador()).not.toBeNull();
      sinLeer(0);
      harness.detectChanges();
      expect(contador()).toBeNull();
    });
  });

  describe('nombre accesible', () => {
    it('incluye la cantidad de no leídas', async () => {
      sinLeer(3);
      const { campana } = await crear();
      expect(campana().getAttribute('aria-label')).toBe('Notificaciones, 3 sin leer');
    });

    it('con más de 99 dice el número real', async () => {
      sinLeer(120);
      const { campana } = await crear();
      expect(campana().getAttribute('aria-label')).toBe('Notificaciones, 120 sin leer');
    });

    it('sin no leídas es "Notificaciones"', async () => {
      const { campana } = await crear();
      expect(campana().getAttribute('aria-label')).toBe('Notificaciones');
    });
  });

  it('en móvil es un enlace que navega a /notificaciones', async () => {
    esEscritorio.set(false);
    const { harness, campana } = await crear();
    expect(campana().tagName).toBe('A');
    expect(campana().getAttribute('href')).toBe('/notificaciones');

    campana().click();
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/notificaciones');
  });

  describe('panel de escritorio', () => {
    it('la campana es un botón que controla el panel', async () => {
      const { campana } = await crear();
      expect(campana().tagName).toBe('BUTTON');
      expect(campana().getAttribute('type')).toBe('button');
      // Cerrado, el panel no existe: no se apunta a un id ausente.
      expect(campana().getAttribute('aria-controls')).toBeNull();
      expect(campana().getAttribute('aria-expanded')).toBe('false');
    });

    it('abre con la campana, mueve el foco al panel y la campana lo vuelve a cerrar', async () => {
      listo([notificacion(1)]);
      const { campana, panel, estable } = await crear();

      campana().click();
      await estable();
      expect(panel()).not.toBeNull();
      expect(panel()!.getAttribute('role')).toBe('dialog');
      expect(panel()!.querySelector('h2')!.textContent!.trim()).toBe('Notificaciones');
      expect(campana().getAttribute('aria-expanded')).toBe('true');
      expect(campana().getAttribute('aria-controls')).toBe(panel()!.id);
      expect(document.activeElement).toBe(panel());

      campana().click();
      await estable();
      expect(panel()).toBeNull();
      expect(campana().getAttribute('aria-expanded')).toBe('false');
    });

    it('Escape lo cierra y el foco vuelve a la campana', async () => {
      listo([notificacion(1)]);
      const { campana, panel, estable } = await crear();
      campana().click();
      await estable();

      panel()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await estable();
      expect(panel()).toBeNull();
      expect(document.activeElement).toBe(campana());
    });

    it('un clic fuera lo cierra y el foco vuelve a la campana', async () => {
      listo([notificacion(1)]);
      const { campana, panel, estable } = await crear();
      campana().click();
      await estable();

      document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
      document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await estable();
      expect(panel()).toBeNull();
      expect(document.activeElement).toBe(campana());
    });

    it('si el foco sale del panel hacia otro control, se cierra sin quitarle el foco', async () => {
      listo([notificacion(1)]);
      const { el, campana, panel, estable } = await crear();
      campana().click();
      await estable();

      const otro = el.querySelector<HTMLButtonElement>('.otro-control')!;
      panel()!.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: otro }));
      otro.focus();
      await estable();
      expect(panel()).toBeNull();
      expect(document.activeElement).toBe(otro);
    });

    it('muestra como máximo 5, con el contenido recortado', async () => {
      listo(Array.from({ length: 8 }, (_, i) => notificacion(i + 1)));
      const { campana, panel, estable } = await crear();
      campana().click();
      await estable();

      expect(panel()!.querySelector('ul')!.getAttribute('role')).toBe('list');
      const filas = panel()!.querySelectorAll('ul > li app-notificacion-item');
      expect(filas).toHaveLength(5);
      expect(filas[0].querySelector('.contenido')!.textContent).toContain('Notificación 8');
      expect(filas[0].querySelector('.contenido')!.classList).toContain('line-clamp-3');
    });

    it('Ver todas navega a /notificaciones y cierra el panel', async () => {
      listo([notificacion(1)]);
      const { campana, panel, estable } = await crear();
      campana().click();
      await estable();

      const verTodas = panel()!.querySelector<HTMLAnchorElement>('a.ver-todas')!;
      expect(verTodas.textContent!.trim()).toBe('Ver todas');
      verTodas.click();
      await estable();
      expect(TestBed.inject(Router).url).toBe('/notificaciones');
      expect(panel()).toBeNull();
    });

    it('marcar desde el panel baja el contador', async () => {
      listo([notificacion(1), notificacion(2)]);
      const { campana, contador, panel, estable } = await crear();
      expect(contador()!.textContent!.trim()).toBe('2');
      campana().click();
      await estable();

      panel()!.querySelector<HTMLButtonElement>('button.marcar')!.click();
      await estable();
      expect(servicio.marcarLeida).toHaveBeenCalledWith(2);
      expect(contador()!.textContent!.trim()).toBe('1');
      expect(campana().getAttribute('aria-label')).toBe('Notificaciones, 1 sin leer');
      expect(panel()).not.toBeNull();
    });

    describe('estados', () => {
      it('cargando: muestra el esqueleto', async () => {
        servicio.estado.set('cargando');
        const { campana, panel, estable } = await crear();
        campana().click();
        await estable();
        expect(panel()!.querySelector('app-estado-carga')).not.toBeNull();
      });

      it('vacío: muestra el estado vacío', async () => {
        listo([]);
        const { campana, panel, estable } = await crear();
        campana().click();
        await estable();
        expect(panel()!.querySelector('app-estado-vacio h2')!.textContent!.trim()).toBe(
          'No tienes notificaciones nuevas',
        );
      });

      it('error: muestra el error y Reintentar vuelve a cargar', async () => {
        servicio.estado.set('error');
        servicio.error.set(new HttpErrorResponse({ status: 0 }));
        const { campana, panel, estable } = await crear();
        servicio.cargar.mockClear();
        campana().click();
        await estable();

        expect(panel()!.querySelector('app-estado-error h2')!.textContent!.trim()).toBe(
          'No pudimos cargar tus notificaciones',
        );
        panel()!.querySelector<HTMLButtonElement>('app-estado-error button')!.click();
        expect(servicio.cargar).toHaveBeenCalledTimes(1);
      });
    });

    it('al pasar a móvil el panel se cierra', async () => {
      listo([notificacion(1)]);
      const { campana, panel, estable } = await crear();
      campana().click();
      await estable();

      esEscritorio.set(false);
      await estable();
      expect(panel()).toBeNull();
    });
  });
});
