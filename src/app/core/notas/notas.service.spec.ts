import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Calificacion, Evaluacion } from './notas.models';
import { NotasService } from './notas.service';

const URL_EVALUACIONES = '/api/notas/evaluaciones';
const URL_CALIFICACIONES = '/api/notas/calificaciones';

const CALIFICACION: Calificacion = { id: 40, evaluacionId: 21, estudianteId: 300, resultado: 5.5 };

const EVALUACION: Evaluacion = {
  id: 21,
  asignacionDocenteId: 5,
  subperiodoAcademicoId: 9,
  nombre: 'Prueba 1',
  fecha: '2026-04-15',
  ponderacion: 30,
};

describe('NotasService', () => {
  let servicio: NotasService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    servicio = TestBed.inject(NotasService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('evaluaciones envía asignacionDocenteId y subperiodoAcademicoId y devuelve la lista', () => {
    let recibidas: Evaluacion[] | undefined;
    servicio
      .evaluaciones({ asignacionDocenteId: 5, subperiodoAcademicoId: 9 })
      .subscribe((lista) => (recibidas = lista));

    const req = http.expectOne((r) => r.url === URL_EVALUACIONES);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys().sort()).toEqual(['asignacionDocenteId', 'subperiodoAcademicoId']);
    expect(req.request.params.get('asignacionDocenteId')).toBe('5');
    expect(req.request.params.get('subperiodoAcademicoId')).toBe('9');
    req.flush([EVALUACION]);
    expect(recibidas).toEqual([EVALUACION]);
  });

  it('crearEvaluacion hace POST con el nombre recortado y sin actor', () => {
    let creada: Evaluacion | undefined;
    servicio
      .crearEvaluacion({
        asignacionDocenteId: 5,
        subperiodoAcademicoId: 9,
        nombre: '  Prueba 1  ',
        fecha: '2026-04-15',
        ponderacion: 30,
      })
      .subscribe((e) => (creada = e));

    const req = http.expectOne(URL_EVALUACIONES);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      asignacionDocenteId: 5,
      subperiodoAcademicoId: 9,
      nombre: 'Prueba 1',
      fecha: '2026-04-15',
      ponderacion: 30,
    });
    expect(Object.keys(req.request.body).some((clave) => clave.endsWith('PersonaRolId'))).toBe(false);
    req.flush(EVALUACION);
    expect(creada).toEqual(EVALUACION);
  });

  it('evaluacion hace GET a /evaluaciones/{id}', () => {
    let recibida: Evaluacion | undefined;
    servicio.evaluacion(21).subscribe((e) => (recibida = e));

    const req = http.expectOne(`${URL_EVALUACIONES}/21`);
    expect(req.request.method).toBe('GET');
    req.flush(EVALUACION);
    expect(recibida).toEqual(EVALUACION);
  });

  it('calificaciones envía solo evaluacionId y devuelve la lista', () => {
    let recibidas: Calificacion[] | undefined;
    servicio.calificaciones(21).subscribe((lista) => (recibidas = lista));

    const req = http.expectOne((r) => r.url === URL_CALIFICACIONES);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual(['evaluacionId']);
    expect(req.request.params.get('evaluacionId')).toBe('21');
    req.flush([CALIFICACION]);
    expect(recibidas).toEqual([CALIFICACION]);
  });

  it('crearCalificacion hace POST con { evaluacionId, estudianteId, resultado } y sin actor', () => {
    let creada: Calificacion | undefined;
    servicio
      .crearCalificacion({ evaluacionId: 21, estudianteId: 300, resultado: 5.5 })
      .subscribe((c) => (creada = c));

    const req = http.expectOne(URL_CALIFICACIONES);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ evaluacionId: 21, estudianteId: 300, resultado: 5.5 });
    expect(Object.keys(req.request.body).some((clave) => clave.endsWith('PersonaRolId'))).toBe(false);
    req.flush(CALIFICACION);
    expect(creada).toEqual(CALIFICACION);
  });

  it('modificarCalificacion hace PATCH a /calificaciones/{id} con { resultado } y sin actor', () => {
    let terminado = false;
    servicio.modificarCalificacion(40, 6).subscribe(() => (terminado = true));

    const req = http.expectOne(`${URL_CALIFICACIONES}/40`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ resultado: 6 });
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(terminado).toBe(true);
  });
});
