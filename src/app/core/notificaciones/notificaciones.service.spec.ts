import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Sesion } from '../auth/auth.models';
import { AuthService } from '../auth/sesion/auth.service';
import { Notificacion } from './notificaciones.models';
import { NotificacionesService } from './notificaciones.service';

const SESION: Sesion = { token: 't', personaId: 7, usuario: 'ana', expiraEn: Date.now() + 3_600_000, roles: [] };
const URL_PERSONA_7 = '/api/comunicaciones/notificaciones/destinatario/7';

function notificacion(id: number, fechaCreacion: string, estado: Notificacion['estado'] = 'ENVIADA'): Notificacion {
  return {
    id,
    destinatarioPersonaId: 7,
    tipoEvento: 'NOTA_REGISTRADA',
    contenido: `Notificación ${id}`,
    estado,
    fechaCreacion,
    fechaLectura: estado === 'LEIDA' ? fechaCreacion : null,
  };
}

/** jsdom siempre dice 'visible': se reemplaza en la instancia y se avisa como lo haría el navegador. */
function ponerVisibilidad(estado: DocumentVisibilityState, avisar = false): void {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => estado });
  if (avisar) document.dispatchEvent(new Event('visibilitychange'));
}

describe('NotificacionesService', () => {
  let servicio: NotificacionesService;
  let http: HttpTestingController;
  const sesion = signal<Sesion | null>(SESION);

  beforeEach(() => {
    // Antes de crear el servicio: el temporizador del refresco nace con la sesión.
    vi.useFakeTimers();
    ponerVisibilidad('visible');
    sesion.set(SESION);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { sesion } },
      ],
    });
    servicio = TestBed.inject(NotificacionesService);
    http = TestBed.inject(HttpTestingController);
    TestBed.tick();
  });

  afterEach(() => {
    http.verify();
    TestBed.resetTestingModule();
    vi.useRealTimers();
    delete (document as { visibilityState?: unknown }).visibilityState;
  });

  it('empieza en estado inicial y sin notificaciones', () => {
    expect(servicio.estado()).toBe('inicial');
    expect(servicio.notificaciones()).toEqual([]);
    expect(servicio.sinLeer()).toBe(0);
  });

  it('pide la lista con el personaId de la sesión', () => {
    servicio.cargar();
    expect(servicio.estado()).toBe('cargando');
    const req = http.expectOne(URL_PERSONA_7);
    expect(req.request.method).toBe('GET');
    req.flush([]);
    expect(servicio.estado()).toBe('listo');
  });

  it('ordena de la más reciente a la más antigua', () => {
    servicio.cargar();
    http.expectOne(URL_PERSONA_7).flush([
      notificacion(1, '2026-12-01T10:00:00Z'),
      notificacion(2, '2026-12-17T09:00:00Z'),
      notificacion(3, '2026-12-10T12:00:00Z'),
    ]);
    expect(servicio.notificaciones().map((n) => n.id)).toEqual([2, 3, 1]);
  });

  it('sinLeer cuenta solo las ENVIADA', () => {
    servicio.cargar();
    http.expectOne(URL_PERSONA_7).flush([
      notificacion(1, '2026-12-01T10:00:00Z', 'ENVIADA'),
      notificacion(2, '2026-12-02T10:00:00Z', 'LEIDA'),
      notificacion(3, '2026-12-03T10:00:00Z', 'ENVIADA'),
    ]);
    expect(servicio.sinLeer()).toBe(2);
  });

  it('recientes tiene como máximo 5, leídas o no, empezando por la más reciente', () => {
    servicio.cargar();
    http.expectOne(URL_PERSONA_7).flush(
      Array.from({ length: 8 }, (_, i) =>
        notificacion(i + 1, `2026-12-0${i + 1}T10:00:00Z`, i % 2 === 0 ? 'LEIDA' : 'ENVIADA'),
      ),
    );
    expect(servicio.recientes().map((n) => n.id)).toEqual([8, 7, 6, 5, 4]);
  });

  it('un error deja el estado en error y guarda el error', () => {
    servicio.cargar();
    http.expectOne(URL_PERSONA_7).flush(null, { status: 500, statusText: 'Error' });
    expect(servicio.estado()).toBe('error');
    expect(servicio.error()).not.toBeNull();
  });

  it('volver a cargar tras un error limpia el error', () => {
    servicio.cargar();
    http.expectOne(URL_PERSONA_7).flush(null, { status: 500, statusText: 'Error' });
    servicio.cargar();
    expect(servicio.error()).toBeNull();
    http.expectOne(URL_PERSONA_7).flush([]);
    expect(servicio.estado()).toBe('listo');
  });

  it('al cerrar sesión la lista se vacía', () => {
    servicio.cargar();
    http.expectOne(URL_PERSONA_7).flush([notificacion(1, '2026-12-01T10:00:00Z')]);

    sesion.set(null);
    TestBed.tick();

    expect(servicio.notificaciones()).toEqual([]);
    expect(servicio.sinLeer()).toBe(0);
    expect(servicio.estado()).toBe('inicial');
  });

  it('una respuesta que llega después de cerrar sesión se descarta', () => {
    servicio.cargar();
    const req = http.expectOne(URL_PERSONA_7);

    sesion.set(null);
    TestBed.tick();

    expect(req.cancelled).toBe(true);
    expect(servicio.notificaciones()).toEqual([]);
  });

  it('sin sesión no hay peticiones', () => {
    sesion.set(null);
    TestBed.tick();
    servicio.cargar();
    http.expectNone(() => true);
    expect(servicio.estado()).toBe('inicial');
  });

  it('al entrar con otra persona no queda nada de la anterior y pide con el nuevo personaId', () => {
    servicio.cargar();
    http.expectOne(URL_PERSONA_7).flush([notificacion(1, '2026-12-01T10:00:00Z')]);

    sesion.set(null);
    TestBed.tick();
    sesion.set({ ...SESION, personaId: 9, usuario: 'otra' });
    TestBed.tick();

    expect(servicio.notificaciones()).toEqual([]);
    servicio.cargar();
    http.expectOne('/api/comunicaciones/notificaciones/destinatario/9').flush([]);
  });

  describe('marcar como leída', () => {
    const urlMarcar = (id: number) => `/api/comunicaciones/notificaciones/${id}/marcar-leida`;
    const esMarcar = (req: { url: string }) => /\/notificaciones\/\d+\/marcar-leida$/.test(req.url);

    function cargarCon(lista: Notificacion[]): void {
      servicio.cargar();
      http.expectOne(URL_PERSONA_7).flush(lista);
    }

    const noLeidas = (cantidad: number) =>
      Array.from({ length: cantidad }, (_, i) => notificacion(i + 1, `2026-12-0${i + 1}T10:00:00Z`));

    it('el contador baja antes de la respuesta', () => {
      cargarCon(noLeidas(2));
      servicio.marcarLeida(1);

      expect(servicio.sinLeer()).toBe(1);
      expect(servicio.notificaciones().find((n) => n.id === 1)?.estado).toBe('LEIDA');
      expect(servicio.marcando().has(1)).toBe(true);

      const req = http.expectOne(urlMarcar(1));
      expect(req.request.method).toBe('PATCH');
      req.flush(null, { status: 204, statusText: 'No Content' });

      expect(servicio.sinLeer()).toBe(1);
      expect(servicio.marcando().has(1)).toBe(false);
    });

    it('un fallo revierte la fila y guarda el error', () => {
      cargarCon(noLeidas(2));
      servicio.marcarLeida(1);
      http.expectOne(urlMarcar(1)).flush(null, { status: 0, statusText: 'Unknown Error' });

      const fila = servicio.notificaciones().find((n) => n.id === 1);
      expect(fila?.estado).toBe('ENVIADA');
      expect(fila?.fechaLectura).toBeNull();
      expect(servicio.sinLeer()).toBe(2);
      expect(servicio.erroresMarcado().has(1)).toBe(true);
      expect(servicio.marcando().has(1)).toBe(false);
    });

    it('reintentar limpia el error anterior', () => {
      cargarCon(noLeidas(1));
      servicio.marcarLeida(1);
      http.expectOne(urlMarcar(1)).flush(null, { status: 500, statusText: 'Error' });

      servicio.marcarLeida(1);
      expect(servicio.erroresMarcado().has(1)).toBe(false);
      http.expectOne(urlMarcar(1)).flush(null, { status: 204, statusText: 'No Content' });
      expect(servicio.sinLeer()).toBe(0);
    });

    it('no pide de nuevo si ya está leída o con un PATCH en curso', () => {
      cargarCon([notificacion(1, '2026-12-01T10:00:00Z', 'LEIDA'), notificacion(2, '2026-12-02T10:00:00Z')]);
      servicio.marcarLeida(1);
      servicio.marcarLeida(2);
      servicio.marcarLeida(2);
      http.expectOne(urlMarcar(2)).flush(null, { status: 204, statusText: 'No Content' });
      http.expectNone(urlMarcar(1));
    });

    it('marcarTodas con 7 no leídas nunca tiene más de 3 peticiones abiertas', async () => {
      cargarCon(noLeidas(7));
      const resultado = servicio.marcarTodas();
      expect(servicio.sinLeer()).toBe(0);

      // `match` saca de la cola lo que devuelve: las abiertas se acumulan aquí.
      const abiertas = http.match(esMarcar);
      let atendidas = 0;
      let maximo = 0;
      while (abiertas.length > 0) {
        maximo = Math.max(maximo, abiertas.length);
        // Responde de a una para que entre la siguiente.
        abiertas.shift()?.flush(null, { status: 204, statusText: 'No Content' });
        atendidas++;
        abiertas.push(...http.match(esMarcar));
      }

      expect(atendidas).toBe(7);
      expect(maximo).toBe(3);

      expect(await resultado).toBe(0);
      expect(servicio.sinLeer()).toBe(0);
    });

    it('marcarTodas con 2 fallos devuelve 2 y las otras 5 quedan leídas', async () => {
      cargarCon(noLeidas(7));
      const resultado = servicio.marcarTodas();

      const fallan = new Set([2, 5]);
      let atendidas = 0;
      let abiertas = http.match(esMarcar);
      while (abiertas.length > 0) {
        for (const req of abiertas) {
          const id = Number(req.request.url.split('/').at(-2));
          if (fallan.has(id)) req.flush(null, { status: 500, statusText: 'Error' });
          else req.flush(null, { status: 204, statusText: 'No Content' });
          atendidas++;
        }
        abiertas = http.match(esMarcar);
      }
      expect(atendidas).toBe(7);

      expect(await resultado).toBe(2);
      expect(servicio.sinLeer()).toBe(2);
      const enviadas = servicio.notificaciones().filter((n) => n.estado === 'ENVIADA').map((n) => n.id);
      expect(enviadas.sort()).toEqual([2, 5]);
    });

    it('marcarTodas sin no leídas resuelve 0 sin peticiones', async () => {
      cargarCon([notificacion(1, '2026-12-01T10:00:00Z', 'LEIDA')]);
      expect(await servicio.marcarTodas()).toBe(0);
      http.expectNone(esMarcar);
    });

    it('un PATCH que falla después de cerrar sesión no toca el estado nuevo', () => {
      cargarCon(noLeidas(1));
      servicio.marcarLeida(1);
      const req = http.expectOne(urlMarcar(1));

      sesion.set(null);
      TestBed.tick();
      req.flush(null, { status: 500, statusText: 'Error' });

      expect(servicio.notificaciones()).toEqual([]);
      expect(servicio.erroresMarcado().size).toBe(0);
    });
  });

  describe('refresco automático', () => {
    const MINUTO = 60_000;

    function cargarCon(lista: Notificacion[]): void {
      servicio.cargar();
      http.expectOne(URL_PERSONA_7).flush(lista);
    }

    it('pide de nuevo a los 60 segundos con la pestaña visible', () => {
      cargarCon([]);
      vi.advanceTimersByTime(MINUTO - 1);
      http.expectNone(URL_PERSONA_7);
      vi.advanceTimersByTime(1);
      http.expectOne(URL_PERSONA_7).flush([notificacion(1, '2026-12-01T10:00:00Z')]);
      expect(servicio.sinLeer()).toBe(1);
    });

    it('no pasa por "cargando": la lista no parpadea', () => {
      cargarCon([notificacion(1, '2026-12-01T10:00:00Z')]);
      vi.advanceTimersByTime(MINUTO);
      expect(servicio.estado()).toBe('listo');
      expect(servicio.notificaciones()).toHaveLength(1);
      http.expectOne(URL_PERSONA_7).flush([notificacion(1, '2026-12-01T10:00:00Z')]);
    });

    it('no pide con la pestaña oculta', () => {
      cargarCon([]);
      ponerVisibilidad('hidden', true);
      vi.advanceTimersByTime(5 * MINUTO);
      http.expectNone(URL_PERSONA_7);
    });

    it('pide una vez al volver a la pestaña', () => {
      cargarCon([]);
      ponerVisibilidad('hidden', true);
      vi.advanceTimersByTime(2 * MINUTO);
      ponerVisibilidad('visible', true);
      http.expectOne(URL_PERSONA_7).flush([]);
    });

    it('un fallo del refresco conserva la lista y no cambia estado', () => {
      cargarCon([notificacion(1, '2026-12-01T10:00:00Z')]);
      vi.advanceTimersByTime(MINUTO);
      http.expectOne(URL_PERSONA_7).flush(null, { status: 0, statusText: 'Unknown Error' });
      expect(servicio.estado()).toBe('listo');
      expect(servicio.error()).toBeNull();
      expect(servicio.notificaciones()).toHaveLength(1);
    });

    it('un refresco exitoso tras un error de carga deja el estado en listo', () => {
      servicio.cargar();
      http.expectOne(URL_PERSONA_7).flush(null, { status: 500, statusText: 'Error' });
      vi.advanceTimersByTime(MINUTO);
      http.expectOne(URL_PERSONA_7).flush([]);
      expect(servicio.estado()).toBe('listo');
      expect(servicio.error()).toBeNull();
    });

    it('un marcado pendiente no se pisa', () => {
      cargarCon([notificacion(1, '2026-12-01T10:00:00Z'), notificacion(2, '2026-12-02T10:00:00Z')]);
      servicio.marcarLeida(1);
      const patch = http.expectOne('/api/comunicaciones/notificaciones/1/marcar-leida');

      vi.advanceTimersByTime(MINUTO);
      // El backend aún no procesó el PATCH: devuelve la 1 como ENVIADA.
      http.expectOne(URL_PERSONA_7).flush([
        notificacion(1, '2026-12-01T10:00:00Z'),
        notificacion(2, '2026-12-02T10:00:00Z'),
      ]);
      expect(servicio.notificaciones().find((n) => n.id === 1)?.estado).toBe('LEIDA');
      expect(servicio.sinLeer()).toBe(1);

      patch.flush(null, { status: 204, statusText: 'No Content' });
      expect(servicio.sinLeer()).toBe(1);
    });

    it('un marcado revertido sí toma lo que dice el backend', () => {
      cargarCon([notificacion(1, '2026-12-01T10:00:00Z')]);
      servicio.marcarLeida(1);
      http.expectOne('/api/comunicaciones/notificaciones/1/marcar-leida').flush(null, { status: 500, statusText: 'Error' });

      vi.advanceTimersByTime(MINUTO);
      http.expectOne(URL_PERSONA_7).flush([notificacion(1, '2026-12-01T10:00:00Z', 'LEIDA')]);
      expect(servicio.sinLeer()).toBe(0);
    });

    it('no se superpone con otro refresco en curso', () => {
      cargarCon([]);
      vi.advanceTimersByTime(MINUTO);
      ponerVisibilidad('visible', true);
      vi.advanceTimersByTime(MINUTO);
      http.expectOne(URL_PERSONA_7).flush([]);
    });

    it('sin sesión no hay peticiones', () => {
      cargarCon([]);
      sesion.set(null);
      TestBed.tick();
      vi.advanceTimersByTime(5 * MINUTO);
      ponerVisibilidad('visible', true);
      http.expectNone(URL_PERSONA_7);
    });

    it('al cerrar sesión se cancela un refresco en curso', () => {
      cargarCon([notificacion(1, '2026-12-01T10:00:00Z')]);
      vi.advanceTimersByTime(MINUTO);
      const req = http.expectOne(URL_PERSONA_7);
      sesion.set(null);
      TestBed.tick();
      expect(req.cancelled).toBe(true);
      expect(servicio.notificaciones()).toEqual([]);
    });
  });
});
