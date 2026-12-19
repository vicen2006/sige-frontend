import { Anotacion } from '../../core/anotaciones/anotaciones.models';
import { RolSesion } from '../../core/auth/auth.models';

/**
 * Quién puede modificar la descripción o anular una anotación. Lo decide la interfaz: el backend no comprueba
 * autoría (pendiente en docs/pendientes-backend.md).
 * - DOCENTE: solo las suyas (`autorPersonaRolId` es su rol activo).
 * - INSPECTOR: cualquiera.
 * - Otros roles (DIRECTIVO incluido): ninguna.
 * Una ANULADA no se toca.
 */
export function puedeModificarOAnular(anotacion: Anotacion, rol: RolSesion | null): boolean {
  if (rol === null || anotacion.estado === 'ANULADA') return false;
  if (rol.rol === 'INSPECTOR') return true;
  if (rol.rol === 'DOCENTE') return anotacion.autorPersonaRolId === rol.personaRolId;
  return false;
}
