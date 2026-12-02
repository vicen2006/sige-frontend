import { HttpErrorResponse } from '@angular/common/http';
import { ErrorSesion } from './auth.models';

export type ErrorLogin = 'credenciales' | 'red' | 'sin-roles' | 'otro';

export const MENSAJES_ERROR_LOGIN: Record<ErrorLogin, string> = {
  credenciales: 'Usuario o contraseña incorrectos. Revisa tus datos e inténtalo de nuevo.',
  red: 'No pudimos conectarnos. Revisa tu conexión e inténtalo de nuevo.',
  'sin-roles': 'Tu cuenta aún no tiene un rol asignado. Pídele a la secretaría del colegio que lo active.',
  otro: 'Algo salió mal de nuestro lado. Inténtalo de nuevo en un momento.',
};

export function traducirErrorLogin(error: unknown): ErrorLogin {
  if (error instanceof ErrorSesion) return error.causa === 'sin-roles' ? 'sin-roles' : 'otro';
  if (error instanceof HttpErrorResponse) {
    if (error.status === 401) return 'credenciales';
    if (error.status === 0) return 'red';
  }
  return 'otro';
}
