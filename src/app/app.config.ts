import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { authInterceptor } from './core/auth/sesion/auth.interceptor';
import { AuthService } from './core/auth/sesion/auth.service';
import { RedireccionSesion } from './core/auth/navegacion/redireccion-sesion';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideAppInitializer(() => inject(AuthService).restaurar()),
    provideAppInitializer(() => {
      inject(RedireccionSesion);
    }),
  ]
};
