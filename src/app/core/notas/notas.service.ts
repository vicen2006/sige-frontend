import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ENTORNO } from '../config/entorno';
import { CrearEvaluacionRequest, Evaluacion, FiltroEvaluaciones } from './notas.models';

const URL_EVALUACIONES = `${ENTORNO.apiUrl}/notas/evaluaciones`;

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
}
