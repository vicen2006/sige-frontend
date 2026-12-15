import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../sesion/auth.service';
import { INICIO_POR_ROL } from './rutas';

/**
 * Devuelve `cambiarRol(personaRolId)`, que cambia el rol activo con la sesión iniciada y navega
 * siempre al inicio del rol nuevo (la página actual puede no existir para ese rol).
 * Se llama en un contexto de inyección; la función devuelta se puede usar en cualquier momento.
 */
export function inyectarCambiarRol(): (personaRolId: number) => void {
  const auth = inject(AuthService);
  const router = inject(Router);

  return (personaRolId) => {
    if (auth.personaRolActivo() === personaRolId) return;
    const rol = auth.roles().find((r) => r.personaRolId === personaRolId);
    if (!rol) return;

    auth.elegirRol(personaRolId);
    void router.navigateByUrl(INICIO_POR_ROL[rol.rol]);
  };
}
