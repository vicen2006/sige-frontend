import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Pantalla } from '../../../core/layout/pantalla';
import { NotificacionesService } from '../../../core/notificaciones/notificaciones.service';

/** Desde este número el contador muestra "99+". */
const MAXIMO_CONTADOR = 99;

/**
 * Campana de la cabecera con el contador de no leídas.
 * En escritorio es un botón (abre el panel de recientes); en móvil, un enlace a /notificaciones.
 */
@Component({
  selector: 'app-campana',
  imports: [RouterLink, NgTemplateOutlet],
  templateUrl: './campana.html',
  styleUrl: './campana.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Campana implements OnInit {
  private readonly servicio = inject(NotificacionesService);
  protected readonly esEscritorio = inject(Pantalla).esEscritorio;

  protected readonly sinLeer = this.servicio.sinLeer;
  protected readonly contador = computed(() => {
    const n = this.sinLeer();
    return n > MAXIMO_CONTADOR ? `${MAXIMO_CONTADOR}+` : String(n);
  });
  protected readonly etiqueta = computed(() => {
    const n = this.sinLeer();
    return n > 0 ? `Notificaciones, ${n} sin leer` : 'Notificaciones';
  });

  ngOnInit(): void {
    // La cabecera está en todas las páginas con sesión: aquí nace la lista que comparten campana y página.
    if (this.servicio.estado() === 'inicial') this.servicio.cargar();
  }
}
