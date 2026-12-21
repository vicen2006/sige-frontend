import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Evaluacion } from './notas.models';
import { NotasService } from './notas.service';

const URL_EVALUACIONES = '/api/notas/evaluaciones';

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
});
