import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { describirError } from '../../core/http/mensaje-error';

/** Estado de error. Presentacional: traduce el error con `describirError` y solo avisa `reintentar`. */
@Component({
  selector: 'app-estado-error',
  templateUrl: './estado-error.html',
  styleUrl: './estado-error.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstadoError {
  readonly error = input.required<unknown>();
  readonly titulo = input('No pudimos cargar esto');
  readonly reintentar = output<void>();

  protected readonly descrito = computed(() => describirError(this.error()));
}
