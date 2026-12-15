import { CdkMenu, CdkMenuGroup, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, viewChild } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Rol } from '../../auth/auth.models';
import { AuthService } from '../../auth/auth.service';
import { inyectarCambiarRol } from '../../auth/cambiar-rol';
import { INFO_ROL, rolesUnicos } from '../../auth/roles-ui';
import { MENU_POR_ROL } from '../menu-por-rol';
import { Pantalla } from '../pantalla';

/** Marco de las rutas con sesión: cabecera, navegación según el rol activo y zona de contenido. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CdkMenuTrigger, CdkMenu, CdkMenuGroup, CdkMenuItem],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {
  private readonly auth = inject(AuthService);
  private readonly contenido = viewChild.required<ElementRef<HTMLElement>>('contenido');

  protected readonly esEscritorio = inject(Pantalla).esEscritorio;
  protected readonly cambiarRol = inyectarCambiarRol();

  protected readonly items = computed(() => {
    const rol = this.auth.rolActivo();
    return rol ? MENU_POR_ROL[rol.rol] : [];
  });
  protected readonly usuario = computed(() => this.auth.sesion()?.usuario ?? '');
  protected readonly tituloRolActivo = computed(() => {
    const rol = this.auth.rolActivo();
    return rol ? INFO_ROL[rol.rol].titulo : '';
  });
  /** Los roles a los que se puede cambiar: uno por nombre, sin el activo. */
  protected readonly otrosRoles = computed(() => {
    const activo = this.auth.rolActivo()?.rol;
    return rolesUnicos(this.auth.roles()).filter((r) => r.rol !== activo);
  });

  protected tituloRol(rol: Rol): string {
    return INFO_ROL[rol].titulo;
  }

  /** Cierre voluntario (sin motivo). `RedireccionSesion` lleva a /login. */
  protected cerrarSesion(): void {
    this.auth.cerrarSesion();
  }

  /** Enlace "Saltar al contenido": mueve el foco a `main` sin pasar por el enrutador. */
  protected saltarAlContenido(evento: Event): void {
    evento.preventDefault();
    this.contenido().nativeElement.focus();
  }
}
