import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Anchos de las filas de esqueleto, en ciclo, para que no parezcan un bloque. */
const ANCHOS = ['100%', '85%', '70%'];

/** Esqueleto de carga. Presentacional: se anuncia como estado con su etiqueta. */
@Component({
  selector: 'app-estado-carga',
  templateUrl: './estado-carga.html',
  styleUrl: './estado-carga.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstadoCarga {
  readonly filas = input(3);
  readonly etiqueta = input('Cargando…');

  protected readonly anchos = computed(() =>
    Array.from({ length: Math.max(0, this.filas()) }, (_, i) => ANCHOS[i % ANCHOS.length]),
  );
}
