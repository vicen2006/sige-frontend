import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Rol } from './auth.models';
import { AuthService } from './auth.service';
import { rutaRetornoSegura } from './rutas';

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
