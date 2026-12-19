import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { AuthService } from '../auth/sesion/auth.service';
import { ENTORNO } from '../config/entorno';
import { Pagina } from '../http/pagina';
import {
  Anotacion,
  AnularAnotacionRequest,
  CrearAnotacionRequest,
  FiltrosAnotaciones,
  ModificarAnotacionRequest,
} from './anotaciones.models';

const URL_ANOTACIONES = `${ENTORNO.apiUrl}/anotaciones/anotaciones`;

/** Lo que pide el formulario: el autor sale siempre del rol activo. */
export type DatosNuevaAnotacion = Omit<CrearAnotacionRequest, 'autorPersonaRolId'>;

/**
 * Anotaciones del establecimiento. Sin estado: cada pantalla guarda el suyo.
 * El actor de crear, modificar y anular es siempre el `personaRolActivo` de la sesión, nunca un dato del formulario.
 */
@Injectable({ providedIn: 'root' })
export class AnotacionesService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  /**
   * `pagina` es 1-based, como en la URL; aquí se convierte al `page` 0-based de la API (único lugar).
   * Los filtros nulos y el estado `TODAS` no se envían.
   */
  listar(filtros: FiltrosAnotaciones, pagina: number, tamano: number): Observable<Pagina<Anotacion>> {
    let params = new HttpParams();
    if (filtros.estado !== 'TODAS') params = params.set('estado', filtros.estado);
    if (filtros.categoria !== null) params = params.set('categoria', filtros.categoria);
    if (filtros.gravedad !== null) params = params.set('gravedad', filtros.gravedad);
    if (filtros.estudianteId !== null) params = params.set('estudianteId', filtros.estudianteId);
    if (filtros.desde !== null) params = params.set('desde', filtros.desde);
    if (filtros.hasta !== null) params = params.set('hasta', filtros.hasta);
    params = params.set('page', pagina - 1).set('size', tamano);

    return this.http.get<Pagina<Anotacion>>(URL_ANOTACIONES, { params });
  }

  obtener(id: number): Observable<Anotacion> {
    return this.http.get<Anotacion>(`${URL_ANOTACIONES}/${id}`);
  }

  /** Todas las anotaciones del estudiante (vigentes y anuladas), sin paginar y sin orden garantizado. */
  porEstudiante(estudianteId: number): Observable<Anotacion[]> {
    return this.http.get<Anotacion[]>(`${URL_ANOTACIONES}/estudiante/${estudianteId}`);
  }

  /** La gravedad solo viaja con NEGATIVA (el contrato la prohíbe en las demás). La descripción va recortada. */
  crear(datos: DatosNuevaAnotacion): Observable<Anotacion> {
    const actor = this.auth.personaRolActivo();
    if (actor === null) return sinRolActivo();

    const cuerpo: CrearAnotacionRequest = {
      estudianteId: datos.estudianteId,
      autorPersonaRolId: actor,
      categoria: datos.categoria,
      gravedad: datos.categoria === 'NEGATIVA' ? datos.gravedad : null,
      descripcion: datos.descripcion.trim(),
    };
    return this.http.post<Anotacion>(URL_ANOTACIONES, cuerpo);
  }

  /** Solo cambia la descripción (recortada). Responde 204. */
  modificar(id: number, descripcion: string): Observable<void> {
    const actor = this.auth.personaRolActivo();
    if (actor === null) return sinRolActivo();

    const cuerpo: ModificarAnotacionRequest = { modificadorPersonaRolId: actor, descripcion: descripcion.trim() };
    return this.http.patch<void>(`${URL_ANOTACIONES}/${id}`, cuerpo);
  }

  /** El motivo va recortado. Responde 204. */
  anular(id: number, motivo: string): Observable<void> {
    const actor = this.auth.personaRolActivo();
    if (actor === null) return sinRolActivo();

    const cuerpo: AnularAnotacionRequest = { anuladorPersonaRolId: actor, motivo: motivo.trim() };
    return this.http.patch<void>(`${URL_ANOTACIONES}/${id}/anular`, cuerpo);
  }
}

/** Las rutas que escriben exigen rol activo (`rolGuard`); esto solo cubre un uso fuera de ellas. */
function sinRolActivo(): Observable<never> {
  return throwError(() => new Error('sin-rol-activo'));
}
