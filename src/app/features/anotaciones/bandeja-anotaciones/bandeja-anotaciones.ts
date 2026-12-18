import { ChangeDetectionStrategy, Component, computed, effect, inject, untracked } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { map } from 'rxjs';
import { FiltrosAnotaciones } from '../../../core/anotaciones/anotaciones.models';
import { AnotacionesService } from '../../../core/anotaciones/anotaciones.service';
import { EstadoCarga } from '../../../shared/estado-carga/estado-carga';
import { EstadoError } from '../../../shared/estado-error/estado-error';
import { EstadoVacio } from '../../../shared/estado-vacio/estado-vacio';
import { PersonaNombre } from '../../../shared/persona-nombre/persona-nombre';
import {
  esGravedadAlta,
  ETIQUETA_CATEGORIA,
  ETIQUETA_ESTADO,
  ETIQUETA_GRAVEDAD,
  formatearFechaHora,
} from '../anotaciones.formato';
import { BarraFiltros } from '../filtros-anotaciones/filtros-anotaciones';
import { aQueryParams, hayFiltros, leerFiltros, rangoDeFechasInvalido } from '../filtros-url';

/** Lo que define una consulta: cambiar `anotacion` (el panel) no vuelve a pedir la lista. */
interface Consulta {
  filtros: FiltrosAnotaciones;
  pagina: number;
  tamano: number;
}

const MAXIMO_FILAS_ESQUELETO = 10;

/** Todas las anotaciones del establecimiento (INSPECTOR y DIRECTIVO), en solo lectura. La vista vive en la URL. */
@Component({
  selector: 'app-bandeja-anotaciones',
  imports: [BarraFiltros, EstadoCarga, EstadoError, EstadoVacio, PersonaNombre],
  templateUrl: './bandeja-anotaciones.html',
  styleUrl: './bandeja-anotaciones.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BandejaAnotaciones {
  private readonly servicio = inject(AnotacionesService);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);

  private readonly vista = toSignal(this.ruta.queryParamMap.pipe(map(leerFiltros)), { requireSync: true });

  private readonly consulta = computed<Consulta | undefined>(
    () => {
      const { filtros, pagina, tamano } = this.vista();
      return rangoDeFechasInvalido(filtros) ? undefined : { filtros, pagina, tamano };
    },
    { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) },
  );

  protected readonly anotaciones = rxResource({
    params: () => this.consulta(),
    stream: ({ params }) => this.servicio.listar(params.filtros, params.pagina, params.tamano),
  });

  protected readonly filtros = computed(() => this.vista().filtros);
  protected readonly hayFiltros = computed(() => hayFiltros(this.filtros()));
  protected readonly filasEsqueleto = computed(() => Math.min(this.vista().tamano, MAXIMO_FILAS_ESQUELETO));

  constructor() {
    // Un valor inválido en la URL se ignora y la URL se reescribe sin él (sin dejar una entrada en el historial).
    effect(() => {
      const vista = this.vista();
      if (!vista.corregir) return;
      const queryParams = aQueryParams(vista.filtros, vista.pagina, vista.tamano);
      if (vista.anotacionId !== null) queryParams['anotacion'] = String(vista.anotacionId);
      untracked(() => this.navegar(queryParams, true));
    });
  }

  /** Cada cambio de filtro vuelve a la página 1 y conserva el tamaño. */
  protected aplicarFiltros(filtros: FiltrosAnotaciones): void {
    this.navegar(aQueryParams(filtros, 1, this.vista().tamano));
  }

  /** Vista por defecto: la URL queda sin parámetros. */
  protected limpiarFiltros(): void {
    this.navegar({});
  }

  protected verSoloEstudiante(estudianteId: number): void {
    this.aplicarFiltros({ ...this.filtros(), estudianteId });
  }

  private navegar(queryParams: Params, replaceUrl = false): void {
    void this.router.navigate([], { relativeTo: this.ruta, queryParams, replaceUrl });
  }

  protected readonly categoria = ETIQUETA_CATEGORIA;
  protected readonly gravedad = ETIQUETA_GRAVEDAD;
  protected readonly estado = ETIQUETA_ESTADO;
  protected readonly esGravedadAlta = esGravedadAlta;
  protected readonly formatearFecha = formatearFechaHora;
}
