import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { describirError } from '../../../core/http/mensaje-error';
import { NotificacionesService } from '../../../core/notificaciones/notificaciones.service';
import { Notificacion } from '../../../core/notificaciones/notificaciones.models';
import { formatearFechaRelativa } from '../../../shared/fecha-relativa';

const FECHA_COMPLETA = new Intl.DateTimeFormat('es-CL', { dateStyle: 'full', timeStyle: 'short' });

let siguienteId = 0;

/**
 * Una notificación de la lista (panel de la campana y página). La fila no es interactiva:
 * marcar como leída es un botón explícito, solo en las no leídas.
 */
@Component({
  selector: 'app-notificacion-item',
  templateUrl: './notificacion-item.html',
  styleUrl: './notificacion-item.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificacionItem {
  private readonly servicio = inject(NotificacionesService);

  readonly notificacion = input.required<Notificacion>();
  /** En el panel de la campana el contenido se corta a 3 líneas; en la página va completo. */
  readonly compacta = input(false, { transform: booleanAttribute });

  private readonly fila = viewChild.required<ElementRef<HTMLElement>>('fila');
  protected readonly idContenido = `notificacion-contenido-${siguienteId++}`;

  protected readonly noLeida = computed(() => this.notificacion().estado === 'ENVIADA');
  // Se recalcula con cada refresco (llega un objeto nuevo), suficiente para una fecha relativa.
  protected readonly fechaRelativa = computed(() =>
    formatearFechaRelativa(this.notificacion().fechaCreacion, new Date()),
  );
  protected readonly fechaCompleta = computed(() => FECHA_COMPLETA.format(new Date(this.notificacion().fechaCreacion)));
  protected readonly errorMarcado = computed(() => {
    const errores = this.servicio.erroresMarcado();
    const id = this.notificacion().id;
    return errores.has(id) ? describirError(errores.get(id)).mensaje : null;
  });

  protected marcarLeida(): void {
    this.servicio.marcarLeida(this.notificacion().id);
    // El botón desaparece al marcar: el foco queda en la fila y no se pierde al inicio de la página.
    this.fila().nativeElement.focus();
  }
}
