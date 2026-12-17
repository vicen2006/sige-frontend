import { HttpErrorResponse } from '@angular/common/http';
import { computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EstadoCargaNotificaciones, Notificacion } from '../../../core/notificaciones/notificaciones.models';
import { NotificacionesService } from '../../../core/notificaciones/notificaciones.service';
import { PaginaNotificaciones } from './pagina-notificaciones';

function notificacion(id: number, estado: Notificacion['estado'] = 'ENVIADA'): Notificacion {
  return {
    id,
    destinatarioPersonaId: 7,
    tipoEvento: 'NOTA_REGISTRADA',
    contenido: `Notificación ${id}`,
    estado,
    fechaCreacion: '2026-12-01T10:00:00Z',
    fechaLectura: null,
  };
}

/** Doble del servicio: solo señales y espías, sin HTTP. */
function crearServicioFalso() {
  const notificaciones = signal<Notificacion[]>([]);
  return {
    notificaciones,
    estado: signal<EstadoCargaNotificaciones>('inicial'),
    error: signal<unknown>(null),
    sinLeer: computed(() => notificaciones().filter((n) => n.estado === 'ENVIADA').length),
    erroresMarcado: signal<ReadonlyMap<number, unknown>>(new Map()),
    cargar: vi.fn(),
    marcarLeida: vi.fn(),
    marcarTodas: vi.fn<() => Promise<number>>(),
  };
}

describe('PaginaNotificaciones', () => {
  let servicio: ReturnType<typeof crearServicioFalso>;

  beforeEach(() => {
    servicio = crearServicioFalso();
    TestBed.configureTestingModule({ providers: [{ provide: NotificacionesService, useValue: servicio }] });
  });

  function crear() {
    const fixture: ComponentFixture<PaginaNotificaciones> = TestBed.createComponent(PaginaNotificaciones);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return {
      fixture,
      el,
      botonTodas: () => el.querySelector<HTMLButtonElement>('button.marcar-todas'),
      aviso: () => el.querySelector('.aviso-fallidas'),
    };
  }

  function listo(lista: Notificacion[]): void {
    servicio.notificaciones.set(lista);
    servicio.estado.set('listo');
  }

  it('tiene el título "Notificaciones"', () => {
    expect(crear().el.querySelector('h1')!.textContent!.trim()).toBe('Notificaciones');
  });

  describe('carga', () => {
    it('en estado inicial pide la lista y muestra el esqueleto de tres filas', () => {
      const { el } = crear();
      expect(servicio.cargar).toHaveBeenCalledTimes(1);
      const carga = el.querySelector('app-estado-carga')!;
      expect(carga.querySelectorAll('.fila')).toHaveLength(3);
      expect(carga.textContent).toContain('Cargando notificaciones…');
    });

    it('si la lista ya está cargada no la vuelve a pedir', () => {
      listo([notificacion(1)]);
      crear();
      expect(servicio.cargar).not.toHaveBeenCalled();
    });

    it('mientras carga muestra el esqueleto', () => {
      servicio.estado.set('cargando');
      expect(crear().el.querySelector('app-estado-carga')).not.toBeNull();
    });
  });

  it('vacío: muestra el estado vacío', () => {
    listo([]);
    const vacio = crear().el.querySelector('app-estado-vacio')!;
    expect(vacio.querySelector('h2')!.textContent!.trim()).toBe('No tienes notificaciones nuevas');
    expect(vacio.textContent).toContain('Cuando haya novedades de tus cursos, las verás aquí.');
  });

  describe('error', () => {
    beforeEach(() => {
      servicio.estado.set('error');
      servicio.error.set(new HttpErrorResponse({ status: 0 }));
    });

    it('muestra el título del error', () => {
      const error = crear().el.querySelector('app-estado-error')!;
      expect(error.querySelector('h2')!.textContent!.trim()).toBe('No pudimos cargar tus notificaciones');
    });

    it('Reintentar vuelve a cargar', () => {
      const { el } = crear();
      servicio.cargar.mockClear();
      el.querySelector<HTMLButtonElement>('app-estado-error button')!.click();
      expect(servicio.cargar).toHaveBeenCalledTimes(1);
    });
  });

  describe('lista', () => {
    it('muestra una fila por notificación, en el orden del servicio', () => {
      listo([notificacion(3), notificacion(1, 'LEIDA'), notificacion(2)]);
      const filas = crear().el.querySelectorAll('ul > li app-notificacion-item');
      expect(Array.from(filas, (f) => f.querySelector('.contenido')!.textContent!.trim())).toEqual([
        expect.stringContaining('Notificación 3'),
        expect.stringContaining('Notificación 1'),
        expect.stringContaining('Notificación 2'),
      ]);
    });

    it('la lista conserva su rol aunque no tenga viñetas', () => {
      listo([notificacion(1)]);
      expect(crear().el.querySelector('ul')!.getAttribute('role')).toBe('list');
    });

    it('conserva los elementos de las filas al refrescar (sin parpadeo)', () => {
      listo([notificacion(1), notificacion(2)]);
      const { fixture, el } = crear();
      const antes = el.querySelector('ul > li');

      servicio.notificaciones.set([{ ...notificacion(1) }, { ...notificacion(2) }]);
      fixture.detectChanges();
      expect(el.querySelector('ul > li')).toBe(antes);
    });
  });

  describe('marcar todas como leídas', () => {
    it('solo aparece si hay no leídas', () => {
      listo([notificacion(1, 'LEIDA')]);
      expect(crear().botonTodas()).toBeNull();
    });

    it('con no leídas aparece y llama a marcarTodas', async () => {
      listo([notificacion(1), notificacion(2)]);
      servicio.marcarTodas.mockResolvedValue(0);
      const { fixture, botonTodas, aviso } = crear();

      expect(botonTodas()!.textContent!.trim()).toBe('Marcar todas como leídas');
      botonTodas()!.click();
      expect(servicio.marcarTodas).toHaveBeenCalledTimes(1);
      await fixture.whenStable();
      fixture.detectChanges();
      expect(aviso()).toBeNull();
    });

    it('se deshabilita mientras marca y no repite la llamada', () => {
      listo([notificacion(1)]);
      servicio.marcarTodas.mockReturnValue(new Promise<number>(() => undefined));
      const { fixture, botonTodas } = crear();

      botonTodas()!.click();
      fixture.detectChanges();
      expect(botonTodas()!.disabled).toBe(true);
      botonTodas()!.click();
      expect(servicio.marcarTodas).toHaveBeenCalledTimes(1);
    });

    it('con fallos muestra el aviso con la cantidad y Reintentar vuelve a marcar', async () => {
      listo([notificacion(1), notificacion(2)]);
      servicio.marcarTodas.mockResolvedValueOnce(2).mockResolvedValueOnce(0);
      const { fixture, el, botonTodas, aviso } = crear();

      botonTodas()!.click();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(aviso()!.getAttribute('role')).toBe('alert');
      expect(aviso()!.textContent).toContain('No pudimos marcar 2 notificaciones.');

      el.querySelector<HTMLButtonElement>('button.reintentar-todas')!.click();
      expect(servicio.marcarTodas).toHaveBeenCalledTimes(2);
      await fixture.whenStable();
      fixture.detectChanges();
      expect(aviso()).toBeNull();
    });

    it('al pulsarlo, el foco pasa al título y no se pierde cuando el botón desaparece', async () => {
      listo([notificacion(1)]);
      servicio.marcarTodas.mockImplementation(async () => {
        servicio.notificaciones.set([notificacion(1, 'LEIDA')]);
        return 0;
      });
      const { fixture, el, botonTodas } = crear();

      botonTodas()!.focus();
      botonTodas()!.click();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(botonTodas()).toBeNull();
      expect(document.activeElement).toBe(el.querySelector('h1'));
    });

    it('Reintentar también deja el foco en el título', async () => {
      listo([notificacion(1)]);
      servicio.marcarTodas.mockResolvedValueOnce(1).mockResolvedValueOnce(0);
      const { fixture, el, botonTodas } = crear();
      botonTodas()!.click();
      await fixture.whenStable();
      fixture.detectChanges();

      el.querySelector<HTMLButtonElement>('button.reintentar-todas')!.click();
      expect(document.activeElement).toBe(el.querySelector('h1'));
    });

    it('el aviso baja y desaparece si las fallidas se marcan una a una', async () => {
      listo([notificacion(1), notificacion(2)]);
      servicio.marcarTodas.mockResolvedValue(2);
      const { fixture, botonTodas, aviso } = crear();
      botonTodas()!.click();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(aviso()!.textContent).toContain('No pudimos marcar 2 notificaciones.');

      servicio.notificaciones.set([notificacion(1, 'LEIDA'), notificacion(2)]);
      fixture.detectChanges();
      expect(aviso()!.textContent).toContain('No pudimos marcar 1 notificación.');

      servicio.notificaciones.set([notificacion(1, 'LEIDA'), notificacion(2, 'LEIDA')]);
      fixture.detectChanges();
      expect(aviso()).toBeNull();
    });

    it('con un solo fallo usa el singular', async () => {
      listo([notificacion(1)]);
      servicio.marcarTodas.mockResolvedValue(1);
      const { fixture, botonTodas, aviso } = crear();

      botonTodas()!.click();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(aviso()!.textContent).toContain('No pudimos marcar 1 notificación.');
    });
  });
});
