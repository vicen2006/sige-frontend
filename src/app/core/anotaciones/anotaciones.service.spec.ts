import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../auth/sesion/auth.service';
import { Pagina } from '../http/pagina';
import { Anotacion, FiltrosAnotaciones } from './anotaciones.models';
import { AnotacionesService } from './anotaciones.service';

const URL_LISTAR = '/api/anotaciones/anotaciones';

const SIN_FILTROS: FiltrosAnotaciones = {
  estado: 'VIGENTE',
  categoria: null,
  gravedad: null,
  estudianteId: null,
  desde: null,
  hasta: null,
};

const ANOTACION: Anotacion = {
  id: 12,
  estudianteId: 30,
  autorPersonaRolId: 4,
  categoria: 'NEGATIVA',
  gravedad: 'GRAVE',
  descripcion: 'Llegó tarde tres veces.',
  fechaCreacion: '2026-12-17T10:30:00',
  estado: 'VIGENTE',
  motivoAnulacion: null,
};

describe('AnotacionesService', () => {
  let servicio: AnotacionesService;
  let http: HttpTestingController;
  const personaRolActivo = signal<number | null>(4);

  beforeEach(() => {
    personaRolActivo.set(4);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { personaRolActivo } },
      ],
    });
    servicio = TestBed.inject(AnotacionesService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('arma los params con todos los filtros', () => {
    servicio
      .listar(
        {
          estado: 'ANULADA',
          categoria: 'NEGATIVA',
          gravedad: 'GRAVISIMA',
          estudianteId: 30,
          desde: '2026-03-01',
          hasta: '2026-06-30',
        },
        3,
        50,
      )
      .subscribe();

    const req = http.expectOne((r) => r.url === URL_LISTAR);
    expect(req.request.method).toBe('GET');
    const params = req.request.params;
    expect(params.get('estado')).toBe('ANULADA');
    expect(params.get('categoria')).toBe('NEGATIVA');
    expect(params.get('gravedad')).toBe('GRAVISIMA');
    expect(params.get('estudianteId')).toBe('30');
    expect(params.get('desde')).toBe('2026-03-01');
    expect(params.get('hasta')).toBe('2026-06-30');
    expect(params.get('size')).toBe('50');
    req.flush({ contenido: [], pagina: 2, tamano: 50, totalElementos: 0, totalPaginas: 0 });
  });

  it('omite los filtros nulos', () => {
    servicio.listar(SIN_FILTROS, 1, 20).subscribe();

    const req = http.expectOne((r) => r.url === URL_LISTAR);
    expect(req.request.params.keys().sort()).toEqual(['estado', 'page', 'size']);
    expect(req.request.params.get('estado')).toBe('VIGENTE');
    req.flush({ contenido: [], pagina: 0, tamano: 20, totalElementos: 0, totalPaginas: 0 });
  });

  it('con estado TODAS no envía estado', () => {
    servicio.listar({ ...SIN_FILTROS, estado: 'TODAS' }, 1, 20).subscribe();

    const req = http.expectOne((r) => r.url === URL_LISTAR);
    expect(req.request.params.has('estado')).toBe(false);
    req.flush({ contenido: [], pagina: 0, tamano: 20, totalElementos: 0, totalPaginas: 0 });
  });

  it('page es 0-based: la página 1 se pide como page=0', () => {
    servicio.listar(SIN_FILTROS, 1, 20).subscribe();
    const primera = http.expectOne((r) => r.url === URL_LISTAR);
    expect(primera.request.params.get('page')).toBe('0');
    primera.flush({ contenido: [], pagina: 0, tamano: 20, totalElementos: 0, totalPaginas: 0 });

    servicio.listar(SIN_FILTROS, 4, 20).subscribe();
    const cuarta = http.expectOne((r) => r.url === URL_LISTAR);
    expect(cuarta.request.params.get('page')).toBe('3');
    cuarta.flush({ contenido: [], pagina: 3, tamano: 20, totalElementos: 0, totalPaginas: 0 });
  });

  it('devuelve la página tal como llega', () => {
    const respuesta: Pagina<Anotacion> = {
      contenido: [ANOTACION],
      pagina: 0,
      tamano: 20,
      totalElementos: 1,
      totalPaginas: 1,
    };
    let recibida: Pagina<Anotacion> | undefined;
    servicio.listar(SIN_FILTROS, 1, 20).subscribe((p) => (recibida = p));

    http.expectOne((r) => r.url === URL_LISTAR).flush(respuesta);
    expect(recibida).toEqual(respuesta);
  });

  it('obtener llama a /{id}', () => {
    let recibida: Anotacion | undefined;
    servicio.obtener(12).subscribe((a) => (recibida = a));

    const req = http.expectOne('/api/anotaciones/anotaciones/12');
    expect(req.request.method).toBe('GET');
    req.flush(ANOTACION);
    expect(recibida).toEqual(ANOTACION);
  });

  it('porEstudiante llama a /estudiante/{id} y devuelve la lista', () => {
    let recibidas: Anotacion[] | undefined;
    servicio.porEstudiante(30).subscribe((lista) => (recibidas = lista));

    const req = http.expectOne('/api/anotaciones/anotaciones/estudiante/30');
    expect(req.request.method).toBe('GET');
    req.flush([ANOTACION]);
    expect(recibidas).toEqual([ANOTACION]);
  });

  describe('crear', () => {
    it('hace POST con el autor del rol activo y la descripción recortada', () => {
      let creada: Anotacion | undefined;
      servicio
        .crear({ estudianteId: 30, categoria: 'NEGATIVA', gravedad: 'GRAVE', descripcion: '  Llegó tarde.  ' })
        .subscribe((a) => (creada = a));

      const req = http.expectOne(URL_LISTAR);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({
        estudianteId: 30,
        autorPersonaRolId: 4,
        categoria: 'NEGATIVA',
        gravedad: 'GRAVE',
        descripcion: 'Llegó tarde.',
      });
      req.flush(ANOTACION);
      expect(creada).toEqual(ANOTACION);
    });

    it('usa el rol activo del momento del envío', () => {
      personaRolActivo.set(9);
      servicio.crear({ estudianteId: 30, categoria: 'POSITIVA', gravedad: null, descripcion: 'Ayudó.' }).subscribe();

      const req = http.expectOne(URL_LISTAR);
      expect(req.request.body.autorPersonaRolId).toBe(9);
      req.flush(ANOTACION);
    });

    it('envía gravedad null si la categoría no es NEGATIVA', () => {
      servicio
        .crear({ estudianteId: 30, categoria: 'ACADEMICA', gravedad: 'LEVE', descripcion: 'Entregó tarde.' })
        .subscribe();

      const req = http.expectOne(URL_LISTAR);
      expect(req.request.body.gravedad).toBeNull();
      req.flush(ANOTACION);
    });

    it('sin rol activo falla sin hacer la petición', () => {
      personaRolActivo.set(null);
      let error: unknown;
      servicio
        .crear({ estudianteId: 30, categoria: 'POSITIVA', gravedad: null, descripcion: 'Ayudó.' })
        .subscribe({ error: (e: unknown) => (error = e) });

      http.expectNone(URL_LISTAR);
      expect(error).toBeInstanceOf(Error);
    });
  });

  it('modificar hace PATCH a /{id} con el modificador del rol activo y la descripción recortada', () => {
    let terminado = false;
    servicio.modificar(12, '  Texto nuevo. ').subscribe(() => (terminado = true));

    const req = http.expectOne('/api/anotaciones/anotaciones/12');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ modificadorPersonaRolId: 4, descripcion: 'Texto nuevo.' });
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(terminado).toBe(true);
  });

  it('anular hace PATCH a /{id}/anular con el anulador del rol activo y el motivo recortado', () => {
    let terminado = false;
    servicio.anular(12, ' Registrada por error. ').subscribe(() => (terminado = true));

    const req = http.expectOne('/api/anotaciones/anotaciones/12/anular');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ anuladorPersonaRolId: 4, motivo: 'Registrada por error.' });
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(terminado).toBe(true);
  });

  it('modificar y anular sin rol activo fallan sin hacer la petición', () => {
    personaRolActivo.set(null);
    const errores: unknown[] = [];
    servicio.modificar(12, 'Texto').subscribe({ error: (e: unknown) => errores.push(e) });
    servicio.anular(12, 'Motivo').subscribe({ error: (e: unknown) => errores.push(e) });

    http.expectNone(() => true);
    expect(errores).toHaveLength(2);
  });
});
