import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ENTORNO } from '../config/entorno';
import { Pagina } from '../http/pagina';
import { Anotacion, FiltrosAnotaciones } from './anotaciones.models';

const URL_ANOTACIONES = `${ENTORNO.apiUrl}/anotaciones/anotaciones`;

/** Anotaciones del establecimiento (INSPECTOR y DIRECTIVO). Sin estado: cada pantalla guarda el suyo. */
@Injectable({ providedIn: 'root' })
export class AnotacionesService {
  private readonly http = inject(HttpClient);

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
}
