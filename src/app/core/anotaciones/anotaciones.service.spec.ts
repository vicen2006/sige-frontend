import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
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

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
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
});
