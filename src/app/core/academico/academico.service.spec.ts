import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Asignatura, Curso, Matricula, SubperiodoAcademico } from './academico.models';
import { AcademicoService } from './academico.service';

const URL = '/api/academico';

describe('AcademicoService', () => {
  let servicio: AcademicoService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    servicio = TestBed.inject(AcademicoService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('periodos envía el estado', () => {
    servicio.periodos('ABIERTO').subscribe();

    const req = http.expectOne((r) => r.url === `${URL}/periodos-academicos`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual(['estado']);
    expect(req.request.params.get('estado')).toBe('ABIERTO');
    req.flush([]);
  });

  it('cursos envía el periodoAcademicoId y devuelve la lista', () => {
    const cursos: Curso[] = [
      { id: 3, nivelEducativoId: 1, periodoAcademicoId: 2, paralelo: 'A', profesorJefePersonaRolId: 7 },
    ];
    let recibidos: Curso[] | undefined;
    servicio.cursos(2).subscribe((lista) => (recibidos = lista));

    const req = http.expectOne((r) => r.url === `${URL}/cursos`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual(['periodoAcademicoId']);
    expect(req.request.params.get('periodoAcademicoId')).toBe('2');
    req.flush(cursos);
    expect(recibidos).toEqual(cursos);
  });

  it('nivelesEducativos no envía params', () => {
    servicio.nivelesEducativos().subscribe();

    const req = http.expectOne(`${URL}/niveles-educativos`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual([]);
    req.flush([]);
  });

  it('matriculas envía cursoId y estado=ACTIVA', () => {
    const matriculas: Matricula[] = [
      {
        id: 50,
        estudianteId: 30,
        cursoId: 3,
        estado: 'ACTIVA',
        motivo: null,
        fechaInicioVigencia: '2026-03-01',
        fechaTerminoVigencia: null,
      },
    ];
    let recibidas: Matricula[] | undefined;
    servicio.matriculas(3, 'ACTIVA').subscribe((lista) => (recibidas = lista));

    const req = http.expectOne((r) => r.url === `${URL}/matriculas`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys().sort()).toEqual(['cursoId', 'estado']);
    expect(req.request.params.get('cursoId')).toBe('3');
    expect(req.request.params.get('estado')).toBe('ACTIVA');
    req.flush(matriculas);
    expect(recibidas).toEqual(matriculas);
  });

  it('asignacionesDocente envía solo docentePersonaRolId', () => {
    servicio.asignacionesDocente(7).subscribe();

    const req = http.expectOne((r) => r.url === `${URL}/asignaciones-docente`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual(['docentePersonaRolId']);
    expect(req.request.params.get('docentePersonaRolId')).toBe('7');
    req.flush([]);
  });

  it('asignaturas no envía params y devuelve la lista', () => {
    const asignaturas: Asignatura[] = [{ id: 4, nombre: 'Matemática' }];
    let recibidas: Asignatura[] | undefined;
    servicio.asignaturas().subscribe((lista) => (recibidas = lista));

    const req = http.expectOne(`${URL}/asignaturas`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual([]);
    req.flush(asignaturas);
    expect(recibidas).toEqual(asignaturas);
  });

  it('subperiodos pide los del periodo por la ruta, sin params', () => {
    const subperiodos: SubperiodoAcademico[] = [
      {
        id: 9,
        periodoAcademicoId: 2,
        nombre: '1er semestre',
        fechaInicio: '2026-03-03',
        fechaTermino: '2026-07-10',
        estado: 'ABIERTO',
      },
    ];
    let recibidos: SubperiodoAcademico[] | undefined;
    servicio.subperiodos(2).subscribe((lista) => (recibidos = lista));

    const req = http.expectOne(`${URL}/periodos-academicos/2/subperiodos`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual([]);
    req.flush(subperiodos);
    expect(recibidos).toEqual(subperiodos);
  });
});
