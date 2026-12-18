import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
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
import { leerFiltros, rangoDeFechasInvalido } from '../filtros-url';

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
  imports: [EstadoCarga, EstadoError, EstadoVacio, PersonaNombre],
  templateUrl: './bandeja-anotaciones.html',
  styleUrl: './bandeja-anotaciones.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BandejaAnotaciones {
  private readonly servicio = inject(AnotacionesService);
  private readonly ruta = inject(ActivatedRoute);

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

  protected readonly filasEsqueleto = computed(() => Math.min(this.vista().tamano, MAXIMO_FILAS_ESQUELETO));

  protected readonly categoria = ETIQUETA_CATEGORIA;
  protected readonly gravedad = ETIQUETA_GRAVEDAD;
  protected readonly estado = ETIQUETA_ESTADO;
  protected readonly esGravedadAlta = esGravedadAlta;
  protected readonly formatearFecha = formatearFechaHora;
}
