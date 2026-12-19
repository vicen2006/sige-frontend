import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Curso, Matricula } from './academico.models';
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
});
