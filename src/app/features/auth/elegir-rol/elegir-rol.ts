import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../../core/auth/sesion/auth.service';
import { rolesUnicos } from '../../../core/auth/roles-ui';
import { INICIO_POR_ROL, rutaRetornoSegura } from '../../../core/auth/navegacion/rutas';
import { SelectorRol } from '../../../shared/selector-rol/selector-rol';

@Component({
  selector: 'app-elegir-rol',
  imports: [SelectorRol],
  templateUrl: './elegir-rol.html',
  styleUrl: './elegir-rol.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ElegirRol {
  private readonly auth = inject(AuthService);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly roles = this.auth.roles;
  protected readonly usuario = computed(() => this.auth.sesion()?.usuario ?? '');
  /** Con cuatro o más roles el selector usa dos columnas en escritorio, y la página se ensancha. */
  protected readonly anchoAmplio = computed(() => rolesUnicos(this.roles()).length >= 4);

  constructor() {
    // Defensa: una sesión sin roles no sirve para entrar. `RedireccionSesion` lleva a /login.
    if (this.auth.estaAutenticado() && this.roles().length === 0) this.auth.cerrarSesion();
  }

  /** Deja activo el rol y va a `retorno` (si es seguro) o al inicio del rol. */
  protected elegir(personaRolId: number): void {
    this.auth.elegirRol(personaRolId);
    const rol = this.auth.rolActivo();
    if (rol?.personaRolId !== personaRolId) return;

    const retorno = rutaRetornoSegura(this.ruta.snapshot.queryParamMap.get('retorno'));
    void this.router.navigateByUrl(retorno ?? INICIO_POR_ROL[rol.rol]);
  }

  /** Cierre voluntario (sin motivo). `RedireccionSesion` lleva a /login. */
  protected salir(): void {
    this.auth.cerrarSesion();
  }
}
