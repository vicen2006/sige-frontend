import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ENTORNO } from '../../config/entorno';
import { AuthService } from './auth.service';

const URL_LOGIN = `${ENTORNO.apiUrl}/identidad/auth/login`;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const esDeLaApi = req.url.startsWith(`${ENTORNO.apiUrl}/`);
  const esLogin = req.method === 'POST' && req.url === URL_LOGIN;
  if (!esDeLaApi || esLogin) return next(req);

  const auth = inject(AuthService);
  const token = auth.sesion()?.token ?? null;
  if (token === null) return next(req);

  const conToken = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  return next(conToken).pipe(
    catchError((error: unknown) => {
      // Un 401 tardío de una sesión anterior no debe cerrar la sesión actual.
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        auth.sesion()?.token === token
      ) {
        auth.cerrarSesion('rechazada');
      }
      return throwError(() => error);
    }),
  );
};
