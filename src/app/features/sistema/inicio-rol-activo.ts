import { computed, inject, Signal } from '@angular/core';
import { INICIO_POR_ROL } from '../../core/auth/navegacion/rutas';
import { AuthService } from '../../core/auth/sesion/auth.service';

/** Inicio del rol activo. Las páginas de sistema viven dentro del `Shell`, así que siempre hay rol activo. */
export function inyectarInicioRolActivo(): Signal<string> {
  const auth = inject(AuthService);
  return computed(() => {
    const rol = auth.rolActivo();
    return rol ? INICIO_POR_ROL[rol.rol] : '/';
  });
}
