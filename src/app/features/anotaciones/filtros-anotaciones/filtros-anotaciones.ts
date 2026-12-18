import { ChangeDetectionStrategy, Component, computed, effect, input, output, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  CategoriaAnotacion,
  EstadoAnotacion,
  FiltrosAnotaciones,
  GravedadAnotacion,
} from '../../../core/anotaciones/anotaciones.models';
import { PersonaNombre } from '../../../shared/persona-nombre/persona-nombre';
import { ETIQUETA_CATEGORIA, ETIQUETA_GRAVEDAD } from '../anotaciones.formato';
import { hayFiltros, rangoDeFechasInvalido } from '../filtros-url';

type EstadoFiltro = EstadoAnotacion | 'TODAS';

/**
 * El navegador deja el valor de `<input type="date">` vacío hasta que la fecha está completa, pero al
 * escribir el año pasa por 0002, 0020, 0202: esos no se aplican.
 */
const ANIO_MINIMO = 1900;

let siguienteId = 0;

/**
 * Filtros de la bandeja. Presentacional: refleja `filtros` (lo que dice la URL) y avisa cada cambio con
 * `cambiar`, ya sin combinaciones imposibles; quien lo usa escribe la URL.
 */
@Component({
  selector: 'app-filtros-anotaciones',
  imports: [ReactiveFormsModule, PersonaNombre],
  templateUrl: './filtros-anotaciones.html',
  styleUrl: './filtros-anotaciones.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BarraFiltros {
  readonly filtros = input.required<FiltrosAnotaciones>();
  readonly cambiar = output<FiltrosAnotaciones>();
  readonly limpiar = output<void>();

  protected readonly id = `filtros-anotaciones-${siguienteId++}`;
  protected readonly categorias = Object.entries(ETIQUETA_CATEGORIA) as [CategoriaAnotacion, string][];
  protected readonly gravedades = Object.entries(ETIQUETA_GRAVEDAD) as [GravedadAnotacion, string][];

  protected readonly formulario = new FormGroup({
    estado: new FormControl<EstadoFiltro>('VIGENTE', { nonNullable: true }),
    categoria: new FormControl<CategoriaAnotacion | null>(null),
    gravedad: new FormControl<GravedadAnotacion | null>(null),
    desde: new FormControl('', { nonNullable: true }),
    hasta: new FormControl('', { nonNullable: true }),
  });

  protected readonly rangoInvalido = computed(() => rangoDeFechasInvalido(this.filtros()));
  protected readonly hayFiltros = computed(() => hayFiltros(this.filtros()));
  /** POSITIVA y ACADEMICA no tienen gravedad. */
  protected readonly gravedadNoAplica = computed(() => {
    const categoria = this.filtros().categoria;
    return categoria === 'POSITIVA' || categoria === 'ACADEMICA';
  });

  constructor() {
    effect(() => {
      const filtros = this.filtros();
      const noAplica = this.gravedadNoAplica();
      untracked(() => this.reflejar(filtros, noAplica));
    });

    const { estado, categoria, gravedad, desde, hasta } = this.formulario.controls;
    estado.valueChanges.pipe(takeUntilDestroyed()).subscribe((valor) => this.emitir({ estado: valor }));
    // Una gravedad solo existe en NEGATIVA: cualquier otra categoría (o "Todas") la limpia.
    categoria.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((valor) =>
        this.emitir({ categoria: valor, gravedad: valor === 'NEGATIVA' ? this.filtros().gravedad : null }),
      );
    gravedad.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((valor) =>
        this.emitir(valor === null ? { gravedad: null } : { gravedad: valor, categoria: 'NEGATIVA' }),
      );
    desde.valueChanges.pipe(takeUntilDestroyed()).subscribe((valor) => this.emitirFecha('desde', valor));
    hasta.valueChanges.pipe(takeUntilDestroyed()).subscribe((valor) => this.emitirFecha('hasta', valor));
  }

  protected quitarEstudiante(): void {
    this.emitir({ estudianteId: null });
  }

  private emitirFecha(campo: 'desde' | 'hasta', valor: string): void {
    if (valor === '') {
      this.emitir({ [campo]: null });
      return;
    }
    if (Number(valor.slice(0, 4)) >= ANIO_MINIMO) this.emitir({ [campo]: valor });
  }

  private emitir(cambios: Partial<FiltrosAnotaciones>): void {
    this.cambiar.emit({ ...this.filtros(), ...cambios });
  }

  /** Copia la URL al formulario sin volver a emitir. */
  private reflejar(filtros: FiltrosAnotaciones, gravedadNoAplica: boolean): void {
    this.formulario.setValue(
      {
        estado: filtros.estado,
        categoria: filtros.categoria,
        gravedad: filtros.gravedad,
        desde: filtros.desde ?? '',
        hasta: filtros.hasta ?? '',
      },
      { emitEvent: false },
    );
    const { gravedad } = this.formulario.controls;
    if (gravedadNoAplica) gravedad.disable({ emitEvent: false });
    else gravedad.enable({ emitEvent: false });
  }
}
