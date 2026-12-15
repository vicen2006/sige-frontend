import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Estado vacío. Presentacional: título, mensaje, icono opcional y un espacio para la acción sugerida. */
@Component({
  selector: 'app-estado-vacio',
  templateUrl: './estado-vacio.html',
  styleUrl: './estado-vacio.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstadoVacio {
  readonly titulo = input.required<string>();
  readonly mensaje = input.required<string>();
  /** Nombre de un icono del kit (`public/iconos-ui`), sin extensión. */
  readonly icono = input<string>();

  protected readonly urlIcono = computed(() => {
    const icono = this.icono();
    return icono ? `url('/iconos-ui/${icono}.svg')` : null;
  });
}
