import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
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
  private readonly titulo = viewChild.required<ElementRef<HTMLHeadingElement>>('titulo');

  protected readonly marcandoTodas = signal(false);
  /** Ids que fallaron en el último "Marcar todas". */
  private readonly idsFallidos = signal<ReadonlySet<number>>(new Set());

  /**
   * Las que fallaron y siguen sin leer: si la persona las marca una a una (o el refresco las trae leídas),
   * el aviso baja o desaparece solo. 0 = sin aviso.
   */
  protected readonly fallidas = computed(() => {
    if (this.marcandoTodas()) return 0;
    const ids = this.idsFallidos();
    return this.servicio.notificaciones().filter((n) => ids.has(n.id) && n.estado === 'ENVIADA').length;
  });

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
    const intentados = new Set(this.servicio.notificaciones().filter((n) => n.estado === 'ENVIADA').map((n) => n.id));
    this.marcandoTodas.set(true);
    this.idsFallidos.set(new Set());
    // El marcado es optimista: el botón pulsado desaparece al instante. El foco pasa al título
    // para no caer al inicio de la página.
    this.titulo().nativeElement.focus();
    try {
      const cantidad = await this.servicio.marcarTodas();
      // Las que siguen ENVIADA entre las intentadas son las que fallaron (el servicio las revierte).
      this.idsFallidos.set(cantidad > 0 ? intentados : new Set());
    } finally {
      this.marcandoTodas.set(false);
    }
  }
}
