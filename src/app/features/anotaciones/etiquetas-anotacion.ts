import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { EstadoAnotacion, GravedadAnotacion } from '../../core/anotaciones/anotaciones.models';
import { esGravedadAlta, ETIQUETA_ESTADO, ETIQUETA_GRAVEDAD } from './anotaciones.formato';

/**
 * Gravedad siempre con texto. GRAVE y GRAVISIMA además llevan icono y rojo de alerta: no dependen solo del
 * color. Sin gravedad, "—" con "No aplica" para lectores de pantalla.
 */
@Component({
  selector: 'app-gravedad-anotacion',
  template: `
    @if (gravedad(); as g) {
      <span class="inline-flex items-center gap-1.5" [class.text-sige-rojo-alerta]="alta()">
        @if (alta()) {
          <span class="icono-alerta inline-block size-4 shrink-0" aria-hidden="true"></span>
        }
        {{ etiquetas[g] }}
      </span>
    } @else {
      <span aria-hidden="true">—</span>
      <span class="sr-only">No aplica</span>
    }
  `,
  styles: `
    /* Icono del kit (public/iconos-ui) teñido con el color del texto. */
    .icono-alerta {
      background: currentColor;
      mask: url('/iconos-ui/triangle-alert.svg') center / contain no-repeat;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtiquetaGravedad {
  readonly gravedad = input.required<GravedadAnotacion | null>();
  protected readonly alta = computed(() => esGravedadAlta(this.gravedad()));
  protected readonly etiquetas = ETIQUETA_GRAVEDAD;
}

/** Una ANULADA lleva etiqueta con borde; no se tacha ni se baja el contraste. */
@Component({
  selector: 'app-estado-anotacion',
  template: `
    @if (estado() === 'ANULADA') {
      <span class="etiqueta-anulada rounded-sm border border-sige-tapa/60 px-1.5 py-0.5 text-sm">{{ etiquetas.ANULADA }}</span>
    } @else {
      {{ etiquetas[estado()] }}
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtiquetaEstado {
  readonly estado = input.required<EstadoAnotacion>();
  protected readonly etiquetas = ETIQUETA_ESTADO;
}
