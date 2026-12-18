import { CdkTrapFocus } from '@angular/cdk/a11y';
import { CdkMenu, CdkMenuGroup, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { Rol } from '../../auth/auth.models';
import { AuthService } from '../../auth/sesion/auth.service';
import { inyectarCambiarRol } from '../../auth/navegacion/cambiar-rol';
import { INFO_ROL, rolesUnicos } from '../../auth/roles-ui';
import { PersonasService } from '../../personas/personas.service';
import { Avatar } from '../../../shared/avatar/avatar';
import { Campana } from '../../../features/notificaciones/campana/campana';
import { MENU_POR_ROL, partirMenuMovil } from '../menu-por-rol';
import { Pantalla } from '../pantalla';

/** Roles que en móvil o tablet usan la barra inferior; los demás usan el cajón lateral. */
const ROLES_CON_BARRA_INFERIOR: Rol[] = ['APODERADO', 'ESTUDIANTE'];

export type Navegacion = 'lateral' | 'cajon' | 'inferior';

/** Marco de las rutas con sesión: cabecera, navegación según el rol activo y zona de contenido. */
@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    NgTemplateOutlet,
    CdkTrapFocus,
    CdkMenuTrigger,
    CdkMenu,
    CdkMenuGroup,
    CdkMenuItem,
    Avatar,
    Campana,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {
  private readonly auth = inject(AuthService);
  private readonly personas = inject(PersonasService);
  private readonly esEscritorio = inject(Pantalla).esEscritorio;
  private readonly contenido = viewChild.required<ElementRef<HTMLElement>>('contenido');
  private readonly botonMas = viewChild<ElementRef<HTMLButtonElement>>('botonMas');

  protected readonly cambiarRol = inyectarCambiarRol();

  protected readonly items = computed(() => {
    const rol = this.auth.rolActivo();
    return rol ? MENU_POR_ROL[rol.rol] : [];
  });
  protected readonly menuMovil = computed(() => partirMenuMovil(this.items()));
  protected readonly navegacion = computed<Navegacion>(() => {
    if (this.esEscritorio()) return 'lateral';
    const rol = this.auth.rolActivo()?.rol;
    return rol && ROLES_CON_BARRA_INFERIOR.includes(rol) ? 'inferior' : 'cajon';
  });

  private readonly _cajonAbierto = signal(false);
  private readonly _masAbierto = signal(false);
  /** Al pasar a escritorio los paneles móviles dejan de existir, aunque hayan quedado abiertos. */
  protected readonly cajonAbierto = computed(() => this._cajonAbierto() && this.navegacion() === 'cajon');
  protected readonly masAbierto = computed(() => this._masAbierto() && this.navegacion() === 'inferior');

  /** Nombre de la persona de la sesión. Mientras carga o si falla, la cabecera sigue mostrando el `usuario`. */
  protected readonly persona = rxResource({
    params: () => this.auth.sesion()?.personaId,
    stream: ({ params }) => this.personas.porPersonaId(params),
  });
  private readonly usuario = computed(() => this.auth.sesion()?.usuario ?? '');
  protected readonly nombreVisible = computed(() =>
    this.persona.hasValue() ? this.persona.value().nombreCompleto : this.usuario(),
  );
  protected readonly tituloRolActivo = computed(() => {
    const rol = this.auth.rolActivo();
    return rol ? INFO_ROL[rol.rol].titulo : '';
  });
  /** Los roles a los que se puede cambiar: uno por nombre, sin el activo. */
  protected readonly otrosRoles = computed(() => {
    const activo = this.auth.rolActivo()?.rol;
    return rolesUnicos(this.auth.roles()).filter((r) => r.rol !== activo);
  });

  constructor() {
    const injector = inject(Injector);
    let rutaAnterior: string | null = null;
    inject(Router)
      .events.pipe(
        filter((evento) => evento instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((evento) => {
        const ruta = evento.urlAfterRedirects.split(/[?#]/)[0];
        const mismaRuta = ruta === rutaAnterior;
        rutaAnterior = ruta;
        // La carga inicial (id 1) no mueve el foco: así "Saltar al contenido" sigue siendo lo primero al tabular.
        // Si solo cambian los query params (filtros, página, panel de detalle), la pantalla maneja su foco.
        if (evento.id === 1 || mismaRuta) return;
        // Tras el render: así gana al foco que devuelve el cajón al cerrarse por elegir un destino.
        afterNextRender(() => this.contenido().nativeElement.focus(), { injector });
      });
  }

  protected tituloRol(rol: Rol): string {
    return INFO_ROL[rol].titulo;
  }

  /** El cajón atrapa el foco y, al cerrarse, `cdkTrapFocusAutoCapture` lo devuelve al botón que lo abrió. */
  protected abrirCajon(): void {
    this._cajonAbierto.set(true);
  }

  protected cerrarCajon(): void {
    this._cajonAbierto.set(false);
  }

  protected alternarMas(): void {
    this._masAbierto.update((abierto) => !abierto);
  }

  /** Cierra el panel "Más" y devuelve el foco a su botón. */
  protected cerrarMas(): void {
    this._masAbierto.set(false);
    this.botonMas()?.nativeElement.focus();
  }

  /** Al elegir un destino se cierran los paneles móviles. */
  protected cerrarPaneles(): void {
    this._cajonAbierto.set(false);
    this._masAbierto.set(false);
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
