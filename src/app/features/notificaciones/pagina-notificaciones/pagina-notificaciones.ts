import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { NotificacionesService } from '../../../core/notificaciones/notificaciones.service';
import { EstadoCarga } from '../../../shared/estado-carga/estado-carga';
import { EstadoError } from '../../../shared/estado-error/estado-error';
import { EstadoVacio } from '../../../shared/estado-vacio/estado-vacio';
import { NotificacionItem } from '../notificacion-item/notificacion-item';

/** Todas las notificaciones de la persona, con cualquier rol activo. */
@Component({
  selector: 'app-pagina-notificaciones',
  imports: [EstadoCarga, EstadoError, EstadoVacio, NotificacionItem],
  templateUrl: './pagina-notificaciones.html',
  styleUrl: './pagina-notificaciones.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaginaNotificaciones implements OnInit {
  protected readonly servicio = inject(NotificacionesService);

  protected readonly marcandoTodas = signal(false);
  /** Cuántas fallaron en el último "Marcar todas"; 0 = sin aviso. */
  protected readonly fallidas = signal(0);

  protected readonly avisoFallidas = computed(() => {
    const n = this.fallidas();
    return n === 1 ? 'No pudimos marcar 1 notificación.' : `No pudimos marcar ${n} notificaciones.`;
  });

  ngOnInit(): void {
    // Si la campana ya cargó la lista, no se vuelve a pedir: el refresco la mantiene al día.
    const estado = this.servicio.estado();
    if (estado === 'inicial' || estado === 'error') this.servicio.cargar();
  }

  protected async marcarTodas(): Promise<void> {
    if (this.marcandoTodas()) return;
    this.marcandoTodas.set(true);
    this.fallidas.set(0);
    try {
      this.fallidas.set(await this.servicio.marcarTodas());
    } finally {
      this.marcandoTodas.set(false);
    }
  }
}
