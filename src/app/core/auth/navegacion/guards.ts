import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Rol } from '../auth.models';
import { AuthService } from '../sesion/auth.service';
import { INICIO_POR_ROL, rutaRetornoSegura } from './rutas';

/** Sin sesión va a `/login`; con sesión pero sin rol activo, a `/elegir-rol`. Ambos con `retorno`. */
export const sesionGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.rolActivo() !== null) return true;

  const retorno = rutaRetornoSegura(state.url);
  const queryParams = retorno ? { retorno } : undefined;
  const destino = auth.estaAutenticado() ? '/elegir-rol' : '/login';
  return router.createUrlTree([destino], { queryParams });
};

/** Deja pasar solo si el rol activo es uno de los indicados. Se usa en rutas que ya pasaron `sesionGuard`. */
export function rolGuard(...roles: Rol[]): CanActivateFn {
  return () => {
    const rol = inject(AuthService).rolActivo()?.rol;
    if (rol !== undefined && roles.includes(rol)) return true;
    return inject(Router).createUrlTree(['/sin-permiso']);
  };
}

/** Para pantallas públicas (`/login`): con rol activo va a su inicio; con sesión sin rol activo, a `/elegir-rol`. */
export const invitadoGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const rol = auth.rolActivo();
  if (rol !== null) return router.createUrlTree([INICIO_POR_ROL[rol.rol]]);
  if (auth.estaAutenticado()) return router.createUrlTree(['/elegir-rol']);
  return true;
};

/** Para `/elegir-rol`: sin sesión va a `/login`; con rol activo, a su inicio; con sesión sin rol activo, deja pasar. */
export const elegirRolGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.estaAutenticado()) return router.createUrlTree(['/login']);
  const rol = auth.rolActivo();
  if (rol !== null) return router.createUrlTree([INICIO_POR_ROL[rol.rol]]);
  return true;
};
