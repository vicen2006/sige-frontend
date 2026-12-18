import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

let siguienteId = 0;

/**
 * Paginación de una lista paginada en el servidor. Presentacional: muestra el rango y avisa
 * `cambiarPagina` (1-based) y `cambiarTamano`; quien la usa decide (normalmente, escribir la URL).
 *
 * Anterior y Siguiente usan `aria-disabled` en vez de `disabled`: al llegar a la última página
 * el foco se queda en el botón en vez de saltar al inicio del documento.
 */
@Component({
  selector: 'app-paginacion',
  templateUrl: './paginacion.html',
  styleUrl: './paginacion.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Paginacion {
  /** 1-based. */
  readonly pagina = input.required<number>();
  readonly tamano = input.required<number>();
  readonly totalElementos = input.required<number>();
  readonly totalPaginas = input.required<number>();
  readonly tamanos = input<readonly number[]>([20, 50, 100]);
  /** Lo que se cuenta, en plural: "Mostrando 1–20 de 135 anotaciones". */
  readonly elementos = input('elementos');

  readonly cambiarPagina = output<number>();
  readonly cambiarTamano = output<number>();

  protected readonly idTamano = `paginacion-tamano-${siguienteId++}`;

  protected readonly desde = computed(() =>
    this.totalElementos() === 0 ? 0 : (this.pagina() - 1) * this.tamano() + 1,
  );
  protected readonly hasta = computed(() => Math.min(this.pagina() * this.tamano(), this.totalElementos()));
  protected readonly paginas = computed(() => Math.max(1, this.totalPaginas()));
  protected readonly esPrimera = computed(() => this.pagina() <= 1);
  protected readonly esUltima = computed(() => this.pagina() >= this.paginas());

  protected anterior(): void {
    if (!this.esPrimera()) this.cambiarPagina.emit(this.pagina() - 1);
  }

  protected siguiente(): void {
    if (!this.esUltima()) this.cambiarPagina.emit(this.pagina() + 1);
  }

  protected elegirTamano(valor: string): void {
    const tamano = Number(valor);
    if (tamano !== this.tamano()) this.cambiarTamano.emit(tamano);
  }
}
