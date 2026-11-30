import { computed, Injectable, signal } from '@angular/core';
import { MotivoCierre, RolSesion, Sesion } from './auth.models';
import {
  borrarSesion,
  guardarRolActivo,
  guardarToken,
  leerRolActivo,
  leerToken,
} from './almacen-sesion';
import { decodificarJwt } from './jwt';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly _sesion = signal<Sesion | null>(null);
  private readonly _rolActivo = signal<RolSesion | null>(null);
  private readonly _motivoCierre = signal<MotivoCierre | null>(null);

  readonly sesion = this._sesion.asReadonly();
  readonly rolActivo = this._rolActivo.asReadonly();
  readonly motivoCierre = this._motivoCierre.asReadonly();

  readonly roles = computed(() => this._sesion()?.roles ?? []);
  readonly personaRolActivo = computed(() => this._rolActivo()?.personaRolId ?? null);
  readonly estaAutenticado = computed(() => this._sesion() !== null);

  /** Recupera la sesión guardada, si el token sigue vigente. Se llama al arrancar la aplicación. */
  restaurar(): void {
    const token = leerToken();
    if (token === null) return;

    const sesion = decodificarJwt(token);
    if (sesion === null || Date.now() >= sesion.expiraEn) {
      borrarSesion();
      return;
    }
    this.establecer(sesion, leerRolActivo());
  }

  /** Cambia el rol activo. Ignora un `personaRolId` que no está en el token. */
  elegirRol(personaRolId: number): void {
    const rol = this.roles().find((r) => r.personaRolId === personaRolId);
    if (!rol) return;
    this._rolActivo.set(rol);
    guardarRolActivo(rol.personaRolId);
  }

  /** Cierra la sesión. Sin `motivo` es un cierre voluntario. Si ya no hay sesión, no hace nada. */
  cerrarSesion(motivo?: MotivoCierre): void {
    if (this._sesion() === null) return;
    borrarSesion();
    this._sesion.set(null);
    this._rolActivo.set(null);
    this._motivoCierre.set(motivo ?? null);
  }

  private establecer(sesion: Sesion, personaRolIdGuardado: number | null): void {
    const guardado = sesion.roles.find((r) => r.personaRolId === personaRolIdGuardado);
    const activo = guardado ?? (sesion.roles.length === 1 ? sesion.roles[0] : null);

    this._sesion.set(sesion);
    this._rolActivo.set(activo);
    this._motivoCierre.set(null);
    guardarToken(sesion.token);
    if (activo) guardarRolActivo(activo.personaRolId);
  }
}
