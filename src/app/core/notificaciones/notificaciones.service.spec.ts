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

describe('NotificacionesService', () => {
  let servicio: NotificacionesService;
  let http: HttpTestingController;
  const sesion = signal<Sesion | null>(SESION);

  beforeEach(() => {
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

  afterEach(() => http.verify());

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
});
