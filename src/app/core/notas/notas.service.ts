import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ENTORNO } from '../config/entorno';
import {
  Calificacion,
  CrearCalificacionRequest,
  CrearEvaluacionRequest,
  Evaluacion,
  FiltroEvaluaciones,
  ModificarCalificacionRequest,
} from './notas.models';

const URL_EVALUACIONES = `${ENTORNO.apiUrl}/notas/evaluaciones`;
const URL_CALIFICACIONES = `${ENTORNO.apiUrl}/notas/calificaciones`;

/** Evaluaciones y notas. Sin estado: cada pantalla guarda el suyo. */
@Injectable({ providedIn: 'root' })
export class NotasService {
  private readonly http = inject(HttpClient);

  /** Evaluaciones de una asignación en un subperiodo, en el orden del backend (fecha ascendente). */
  evaluaciones(filtro: FiltroEvaluaciones): Observable<Evaluacion[]> {
    const params = new HttpParams()
      .set('asignacionDocenteId', filtro.asignacionDocenteId)
      .set('subperiodoAcademicoId', filtro.subperiodoAcademicoId);
    return this.http.get<Evaluacion[]>(URL_EVALUACIONES, { params });
  }

  /** El contrato no lleva actor en este body. El nombre va recortado. */
  crearEvaluacion(datos: CrearEvaluacionRequest): Observable<Evaluacion> {
    const cuerpo: CrearEvaluacionRequest = {
      asignacionDocenteId: datos.asignacionDocenteId,
      subperiodoAcademicoId: datos.subperiodoAcademicoId,
      nombre: datos.nombre.trim(),
      fecha: datos.fecha,
      ponderacion: datos.ponderacion,
    };
    return this.http.post<Evaluacion>(URL_EVALUACIONES, cuerpo);
  }

  /** 404 si no existe. */
  evaluacion(id: number): Observable<Evaluacion> {
    return this.http.get<Evaluacion>(`${URL_EVALUACIONES}/${id}`);
  }

  /** Notas de una evaluación. `evaluacionId` es obligatorio (422 si falta). */
  calificaciones(evaluacionId: number): Observable<Calificacion[]> {
    const params = new HttpParams().set('evaluacionId', evaluacionId);
    return this.http.get<Calificacion[]>(URL_CALIFICACIONES, { params });
  }

  /** El contrato no lleva actor en este body. 409 si el estudiante ya tiene nota. */
  crearCalificacion(datos: CrearCalificacionRequest): Observable<Calificacion> {
    const cuerpo: CrearCalificacionRequest = {
      evaluacionId: datos.evaluacionId,
      estudianteId: datos.estudianteId,
      resultado: datos.resultado,
    };
    return this.http.post<Calificacion>(URL_CALIFICACIONES, cuerpo);
  }

  /** Responde 204 sin cuerpo. El contrato no lleva actor en este body. */
  modificarCalificacion(id: number, resultado: number): Observable<void> {
    const cuerpo: ModificarCalificacionRequest = { resultado };
    return this.http.patch<void>(`${URL_CALIFICACIONES}/${id}`, cuerpo);
  }
}
