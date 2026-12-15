import { effect, inject, Injectable, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../sesion/auth.service';
import { rutaRetornoSegura } from './rutas';

/** Único lugar que navega al perder la sesión: así `AuthService` no usa el `Router`. */
@Injectable({ providedIn: 'root' })
export class RedireccionSesion {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private estabaAutenticado = this.auth.estaAutenticado();

  constructor() {
    effect(() => {
      const autenticado = this.auth.estaAutenticado();
      const sesionPerdida = this.estabaAutenticado && !autenticado;
      this.estabaAutenticado = autenticado;
      if (sesionPerdida) untracked(() => this.irALogin());
    });
  }

  private irALogin(): void {
    const urlActual = this.router.url;
    if (urlActual.split(/[?#]/)[0] === '/login') return;

    // Un cierre voluntario (sin motivo) no conserva la página de retorno.
    const retorno = this.auth.motivoCierre() !== null ? rutaRetornoSegura(urlActual) : null;
    const destino = this.router.createUrlTree(['/login'], {
      queryParams: retorno ? { retorno } : undefined,
    });
    void this.router.navigateByUrl(destino);
  }
}
