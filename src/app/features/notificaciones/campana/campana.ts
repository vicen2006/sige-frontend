import { CdkConnectedOverlay, CdkOverlayOrigin, ConnectedPosition } from '@angular/cdk/overlay';
import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DOCUMENT,
  ElementRef,
  inject,
  Injector,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Pantalla } from '../../../core/layout/pantalla';
import { NotificacionesService } from '../../../core/notificaciones/notificaciones.service';
import { EstadoCarga } from '../../../shared/estado-carga/estado-carga';
import { EstadoError } from '../../../shared/estado-error/estado-error';
import { EstadoVacio } from '../../../shared/estado-vacio/estado-vacio';
import { NotificacionItem } from '../notificacion-item/notificacion-item';

/** Desde este número el contador muestra "99+". */
const MAXIMO_CONTADOR = 99;

/** Bajo la campana, alineado a su borde derecho; si no cabe, sobre ella. */
const POSICIONES: ConnectedPosition[] = [
  { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 8 },
  { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -8 },
];

/**
 * Campana de la cabecera con el contador de no leídas.
 * En escritorio es un botón que abre el panel de recientes; en móvil, un enlace a /notificaciones.
 */
@Component({
  selector: 'app-campana',
  imports: [
    RouterLink,
    NgTemplateOutlet,
    CdkOverlayOrigin,
    CdkConnectedOverlay,
    EstadoCarga,
    EstadoError,
    EstadoVacio,
    NotificacionItem,
  ],
  templateUrl: './campana.html',
  styleUrl: './campana.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Campana implements OnInit {
  protected readonly servicio = inject(NotificacionesService);
  private readonly documento = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  protected readonly esEscritorio = inject(Pantalla).esEscritorio;
  private readonly boton = viewChild<ElementRef<HTMLButtonElement>>('boton');
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');

  protected readonly posiciones = POSICIONES;

  protected readonly sinLeer = this.servicio.sinLeer;
  protected readonly contador = computed(() => {
    const n = this.sinLeer();
    return n > MAXIMO_CONTADOR ? `${MAXIMO_CONTADOR}+` : String(n);
  });
  protected readonly etiqueta = computed(() => {
    const n = this.sinLeer();
    return n > 0 ? `Notificaciones, ${n} sin leer` : 'Notificaciones';
  });

  private readonly _abierto = signal(false);
  /** El panel solo existe en escritorio: si la pantalla se angosta, se cierra. */
  protected readonly abierto = computed(() => this._abierto() && this.esEscritorio());
  /** `false` cuando el cierre lleva a otro lugar (Ver todas): ahí el foco lo maneja la navegación. */
  private devolverFoco = true;

  ngOnInit(): void {
    // La cabecera está en todas las páginas con sesión: aquí nace la lista que comparten campana y página.
    if (this.servicio.estado() === 'inicial') this.servicio.cargar();
  }

  protected alternar(): void {
    if (this._abierto()) this.cerrar();
    else this._abierto.set(true);
  }

  protected cerrar(devolverFoco = true): void {
    this.devolverFoco = devolverFoco;
    this._abierto.set(false);
  }

  /** Al abrir, el foco entra al panel para que el teclado siga desde ahí. */
  protected alAbrir(): void {
    afterNextRender(() => this.panel()?.nativeElement.focus(), { injector: this.injector });
  }

  /**
   * Toda forma de cierre pasa por aquí (Escape, clic fuera, la campana, Ver todas).
   * El foco vuelve a la campana si quedó sin dueño (estaba en el panel, que ya no existe);
   * si un clic fuera lo llevó a otro control, se respeta.
   */
  protected alCerrar(): void {
    this._abierto.set(false);
    const activo = this.documento.activeElement;
    if (this.devolverFoco && (activo === null || activo === this.documento.body)) {
      this.boton()?.nativeElement.focus();
    }
    this.devolverFoco = true;
  }

  protected alPresionarTecla(evento: KeyboardEvent): void {
    if (evento.key !== 'Escape' || evento.altKey || evento.ctrlKey || evento.metaKey || evento.shiftKey) return;
    evento.preventDefault();
    this.cerrar();
  }

  /** Si el foco sale del panel con Tab hacia otro control de la página, el panel se cierra. */
  protected alSalirDelPanel(evento: FocusEvent): void {
    const destino = evento.relatedTarget;
    if (!(destino instanceof Node)) return;
    if (this.panel()?.nativeElement.contains(destino) || this.boton()?.nativeElement.contains(destino)) return;
    this.cerrar(false);
  }
}
