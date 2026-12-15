import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, viewChild } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../auth/auth.service';
import { MENU_POR_ROL } from '../menu-por-rol';
import { Pantalla } from '../pantalla';

/** Marco de las rutas con sesión: cabecera, navegación según el rol activo y zona de contenido. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {
  private readonly auth = inject(AuthService);
  private readonly contenido = viewChild.required<ElementRef<HTMLElement>>('contenido');

  protected readonly esEscritorio = inject(Pantalla).esEscritorio;
  protected readonly items = computed(() => {
    const rol = this.auth.rolActivo();
    return rol ? MENU_POR_ROL[rol.rol] : [];
  });

  /** Enlace "Saltar al contenido": mueve el foco a `main` sin pasar por el enrutador. */
  protected saltarAlContenido(evento: Event): void {
    evento.preventDefault();
    this.contenido().nativeElement.focus();
  }
}
