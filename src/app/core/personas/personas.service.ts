import { HttpClient } from '@angular/common/http';
import { effect, inject, Injectable } from '@angular/core';
import { catchError, map, Observable, shareReplay, switchMap, throwError } from 'rxjs';
import { AuthService } from '../auth/sesion/auth.service';
import { ENTORNO } from '../config/entorno';
import {
  crearNombrePersona,
  EstudianteRespuesta,
  NombrePersona,
  PersonaRespuesta,
  PersonaRolRespuesta,
} from './personas.models';

type Cache = Map<number, Observable<NombrePersona>>;

/**
 * Resuelve el nombre de una persona desde cualquiera de sus ids.
 * Caché en memoria por tipo de id: guarda la petición en curso, nunca las fallas, y se vacía al cerrar la sesión.
 */
@Injectable({ providedIn: 'root' })
export class PersonasService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  private readonly porPersona: Cache = new Map();
  private readonly porPersonaRol: Cache = new Map();
  private readonly porEstudiante: Cache = new Map();

  constructor() {
    effect(() => {
      if (this.auth.sesion() === null) this.vaciar();
    });
  }

  /** 1 llamada. */
  porPersonaId(personaId: number): Observable<NombrePersona> {
    return this.resolver(this.porPersona, personaId, () =>
      this.http
        .get<PersonaRespuesta>(`${ENTORNO.apiUrl}/identidad/personas/${personaId}`)
        .pipe(map((persona) => crearNombrePersona(persona))),
    );
  }

  /** 2 llamadas: persona-rol → persona. */
  porPersonaRolId(personaRolId: number): Observable<NombrePersona> {
    return this.resolver(this.porPersonaRol, personaRolId, () =>
      this.http
        .get<PersonaRolRespuesta>(`${ENTORNO.apiUrl}/identidad/persona-roles/${personaRolId}`)
        .pipe(switchMap((personaRol) => this.porPersonaId(personaRol.personaId))),
    );
  }

  /** 3 llamadas: estudiante → persona-rol → persona. */
  porEstudianteId(estudianteId: number): Observable<NombrePersona> {
    return this.resolver(this.porEstudiante, estudianteId, () =>
      this.http
        .get<EstudianteRespuesta>(`${ENTORNO.apiUrl}/estudiantes/estudiantes/${estudianteId}`)
        .pipe(switchMap((estudiante) => this.porPersonaRolId(estudiante.personaRolId))),
    );
  }

  private resolver(cache: Cache, id: number, crear: () => Observable<NombrePersona>): Observable<NombrePersona> {
    const guardada = cache.get(id);
    if (guardada) return guardada;

    const peticion: Observable<NombrePersona> = crear().pipe(
      catchError((error: unknown) => {
        // Solo borra si sigue siendo esta petición (la caché pudo vaciarse entre medio).
        if (cache.get(id) === peticion) cache.delete(id);
        return throwError(() => error);
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    cache.set(id, peticion);
    return peticion;
  }

  private vaciar(): void {
    this.porPersona.clear();
    this.porPersonaRol.clear();
    this.porEstudiante.clear();
  }
}
