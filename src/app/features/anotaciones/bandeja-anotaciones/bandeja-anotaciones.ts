import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { FiltrosAnotaciones } from '../../../core/anotaciones/anotaciones.models';
import { AnotacionesService } from '../../../core/anotaciones/anotaciones.service';
import { AuthService } from '../../../core/auth/sesion/auth.service';
import { Pantalla } from '../../../core/layout/pantalla';
import { EstadoCarga } from '../../../shared/estado-carga/estado-carga';
import { EstadoError } from '../../../shared/estado-error/estado-error';
import { EstadoVacio } from '../../../shared/estado-vacio/estado-vacio';
import { Paginacion } from '../../../shared/paginacion/paginacion';
import { PersonaNombre } from '../../../shared/persona-nombre/persona-nombre';
import { ETIQUETA_CATEGORIA, formatearFechaHora } from '../anotaciones.formato';
import { DetalleAnotacion } from '../detalle-anotacion/detalle-anotacion';
import { EtiquetaEstado, EtiquetaGravedad } from '../etiquetas-anotacion';
import { BarraFiltros } from '../filtros-anotaciones/filtros-anotaciones';
import { aQueryParams, hayFiltros, leerFiltros, rangoDeFechasInvalido, TAMANOS_PAGINA } from '../filtros-url';

/** Lo que define una consulta: cambiar `anotacion` (el panel) no vuelve a pedir la lista. */
interface Consulta {
  filtros: FiltrosAnotaciones;
  pagina: number;
  tamano: number;
}

const MAXIMO_FILAS_ESQUELETO = 10;

/**
 * Todas las anotaciones del establecimiento (INSPECTOR y DIRECTIVO). La vista vive en la URL.
 * DIRECTIVO solo lee; INSPECTOR además registra (lleva al historial por estudiante) y, desde el panel,
 * modifica o anula. Tras un cambio en el panel se vuelve a pedir la misma página.
 */
@Component({
  selector: 'app-bandeja-anotaciones',
  imports: [
    BarraFiltros,
    DetalleAnotacion,
    EstadoCarga,
    EstadoError,
    EstadoVacio,
    EtiquetaEstado,
    EtiquetaGravedad,
    Paginacion,
    PersonaNombre,
    RouterLink,
  ],
  templateUrl: './bandeja-anotaciones.html',
  styleUrl: './bandeja-anotaciones.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BandejaAnotaciones {
  private readonly servicio = inject(AnotacionesService);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly titulo = viewChild.required<ElementRef<HTMLHeadingElement>>('titulo');

  /** Escritorio: tabla. Móvil: lista de filas apiladas. */
  protected readonly esEscritorio = inject(Pantalla).esEscritorio;
  /** Densidad del brief: compacta para Directivo, intermedia para Inspector. */
  protected readonly compacta = computed(() => this.auth.rolActivo()?.rol === 'DIRECTIVO');
  /** Solo INSPECTOR registra desde aquí; DIRECTIVO sigue en solo lectura. */
  protected readonly puedeRegistrar = computed(() => this.auth.rolActivo()?.rol === 'INSPECTOR');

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
  protected readonly pagina = computed(() => this.vista().pagina);
  protected readonly tamano = computed(() => this.vista().tamano);
  protected readonly hayFiltros = computed(() => hayFiltros(this.filtros()));
  protected readonly filasEsqueleto = computed(() => Math.min(this.tamano(), MAXIMO_FILAS_ESQUELETO));

  /**
   * Última página con resultados si la URL pide una que ya no existe (enlace viejo, filas anuladas);
   * `null` si la página pedida es válida. Mientras se corrige, se sigue mostrando "cargando".
   */
  protected readonly paginaCorregida = computed(() => {
    if (!this.anotaciones.hasValue()) return null;
    const { totalPaginas } = this.anotaciones.value();
    return totalPaginas > 0 && this.pagina() > totalPaginas ? totalPaginas : null;
  });

  protected readonly anotacionId = computed(() => this.vista().anotacionId);
  /** Fila que abrió el panel; `null` si se abrió desde la URL (enlace compartido, recarga, Adelante). */
  private readonly filaQueAbrio = signal<number | null>(null);
  /**
   * Abierta desde una fila, el panel usa lo que ya está en la tabla. Desde la URL no hay fila: el panel
   * la pide fresca por id.
   */
  protected readonly anotacionCargada = computed(() => {
    const id = this.anotacionId();
    if (id === null || id !== this.filaQueAbrio() || !this.anotaciones.hasValue()) return undefined;
    return this.anotaciones.value().contenido.find((a) => a.id === id);
  });
  protected readonly idAyudaFila = 'bandeja-anotaciones-ayuda-fila';

  protected readonly tamanos = TAMANOS_PAGINA;
  protected readonly categoria = ETIQUETA_CATEGORIA;
  protected readonly formatearFecha = formatearFechaHora;

  constructor() {
    // Un valor inválido en la URL se ignora y la URL se reescribe sin él (sin dejar una entrada en el historial).
    effect(() => {
      const vista = this.vista();
      if (!vista.corregir) return;
      const queryParams = aQueryParams(vista.filtros, vista.pagina, vista.tamano);
      if (vista.anotacionId !== null) queryParams['anotacion'] = String(vista.anotacionId);
      untracked(() => this.navegar(queryParams, true));
    });

    effect(() => {
      const ultima = this.paginaCorregida();
      if (ultima === null) return;
      untracked(() => this.navegar(aQueryParams(this.filtros(), ultima, this.tamano()), true));
    });

    // Se cierre como se cierre el panel (Cerrar, Escape, clic fuera, Atrás), el foco vuelve a la fila que lo
    // abrió; si no hay (se abrió desde la URL o la fila ya no está), al título de la página.
    let abierta: number | null = null;
    effect(() => {
      const id = this.anotacionId();
      untracked(() => {
        if (abierta !== null && id === null) this.devolverFoco(abierta);
        abierta = id;
      });
    });
  }

  protected abrirDetalle(id: number): void {
    this.filaQueAbrio.set(id);
    this.navegar({ ...aQueryParams(this.filtros(), this.pagina(), this.tamano()), anotacion: String(id) });
  }

  protected cerrarDetalle(): void {
    this.navegar(aQueryParams(this.filtros(), this.pagina(), this.tamano()));
  }

  /** Enter o Espacio sobre la fila (no sobre un botón dentro de ella) abren el detalle. */
  protected alPresionarTeclaEnFila(evento: KeyboardEvent, id: number): void {
    if (evento.target !== evento.currentTarget || (evento.key !== 'Enter' && evento.key !== ' ')) return;
    evento.preventDefault();
    this.abrirDetalle(id);
  }

  private devolverFoco(cerrada: number): void {
    const fila = this.filaQueAbrio() === cerrada ? cerrada : null;
    this.filaQueAbrio.set(null);
    afterNextRender(
      () => {
        const destino =
          fila === null ? null : this.host.nativeElement.querySelector<HTMLElement>(`[data-anotacion="${fila}"]`);
        (destino ?? this.titulo().nativeElement).focus();
      },
      { injector: this.injector },
    );
  }

  /** Cada cambio de filtro vuelve a la página 1 y conserva el tamaño. */
  protected aplicarFiltros(filtros: FiltrosAnotaciones): void {
    this.navegar(aQueryParams(filtros, 1, this.tamano()));
  }

  protected irAPagina(pagina: number): void {
    this.navegar(aQueryParams(this.filtros(), pagina, this.tamano()));
  }

  /** Cambiar el tamaño vuelve a la página 1. */
  protected cambiarTamano(tamano: number): void {
    this.navegar(aQueryParams(this.filtros(), 1, tamano));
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
}
