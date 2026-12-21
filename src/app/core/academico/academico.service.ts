import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ENTORNO } from '../config/entorno';
import {
  AsignacionDocente,
  Asignatura,
  Curso,
  EstadoMatricula,
  EstadoPeriodo,
  Matricula,
  NivelEducativo,
  PeriodoAcademico,
  SubperiodoAcademico,
} from './academico.models';

const URL_ACADEMICO = `${ENTORNO.apiUrl}/academico`;

/** Lecturas del servicio académico. Sin estado: cada pantalla guarda el suyo. */
@Injectable({ providedIn: 'root' })
export class AcademicoService {
  private readonly http = inject(HttpClient);

  periodos(estado: EstadoPeriodo): Observable<PeriodoAcademico[]> {
    const params = new HttpParams().set('estado', estado);
    return this.http.get<PeriodoAcademico[]>(`${URL_ACADEMICO}/periodos-academicos`, { params });
  }

  cursos(periodoAcademicoId: number): Observable<Curso[]> {
    const params = new HttpParams().set('periodoAcademicoId', periodoAcademicoId);
    return this.http.get<Curso[]>(`${URL_ACADEMICO}/cursos`, { params });
  }

  nivelesEducativos(): Observable<NivelEducativo[]> {
    return this.http.get<NivelEducativo[]>(`${URL_ACADEMICO}/niveles-educativos`);
  }

  matriculas(cursoId: number, estado: EstadoMatricula): Observable<Matricula[]> {
    const params = new HttpParams().set('cursoId', cursoId).set('estado', estado);
    return this.http.get<Matricula[]>(`${URL_ACADEMICO}/matriculas`, { params });
  }

  /** Todas las asignaciones del docente: el endpoint no filtra por estado, eso queda al cliente. */
  asignacionesDocente(docentePersonaRolId: number): Observable<AsignacionDocente[]> {
    const params = new HttpParams().set('docentePersonaRolId', docentePersonaRolId);
    return this.http.get<AsignacionDocente[]>(`${URL_ACADEMICO}/asignaciones-docente`, { params });
  }

  asignaturas(): Observable<Asignatura[]> {
    return this.http.get<Asignatura[]>(`${URL_ACADEMICO}/asignaturas`);
  }

  subperiodos(periodoId: number): Observable<SubperiodoAcademico[]> {
    return this.http.get<SubperiodoAcademico[]>(
      `${URL_ACADEMICO}/periodos-academicos/${periodoId}/subperiodos`,
    );
  }
}
