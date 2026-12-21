import { Location } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { AsignacionConNombre, SubperiodoAcademico } from '../../../core/academico/academico.models';
import { AcademicoService } from '../../../core/academico/academico.service';
import { AuthService } from '../../../core/auth/sesion/auth.service';
import { Pantalla } from '../../../core/layout/pantalla';
import { FiltroEvaluaciones } from '../../../core/notas/notas.models';
import { NotasService } from '../../../core/notas/notas.service';
import { EstadoCarga } from '../../../shared/estado-carga/estado-carga';
import { EstadoError } from '../../../shared/estado-error/estado-error';
import { EstadoVacio } from '../../../shared/estado-vacio/estado-vacio';
import { formatearFecha, hoyIso } from '../../../shared/fecha-corta';
import { cargarOfertaAsignaciones } from '../oferta-asignaciones';
import { aQueryParams, leerSeleccion } from '../seleccion-url';
import { ordenarSubperiodos, subperiodoPorDefecto } from '../subperiodo-por-defecto';
import { porcentaje, sumaPonderaciones, textoSuma } from '../suma-ponderaciones';

const FILAS_ESQUELETO = 4;

/**
 * Evaluaciones del docente: elige asignación (y año, si hay más de uno abierto) y subperiodo, y ve sus
 * evaluaciones con la suma de ponderaciones. Escritorio: tabla. Móvil: una fila por evaluación.
 * La selección vive en la URL (`asignacion`, `subperiodo`); el año sale del curso de la asignación.
 * Lo que falta o no sirve en la URL se completa o se descarta con `replaceUrl`.
 */
@Component({
  selector: 'app-lista-evaluaciones',
  imports: [EstadoCarga, EstadoError, EstadoVacio, RouterLink],
  templateUrl: './lista-evaluaciones.html',
  styleUrl: './lista-evaluaciones.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListaEvaluaciones {
  private readonly academico = inject(AcademicoService);
  private readonly notas = inject(NotasService);
  private readonly auth = inject(AuthService);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);

  protected readonly esEscritorio = inject(Pantalla).esEscritorio;

  private readonly seleccion = toSignal(this.ruta.queryParamMap.pipe(map(leerSeleccion)), { requireSync: true });

  protected readonly oferta = rxResource({
    params: () => this.auth.personaRolActivo() ?? undefined,
    stream: ({ params }) => cargarOfertaAsignaciones(this.academico, params),
  });

  /** La asignación de la URL, si se ofrece al docente. */
  protected readonly asignacion = computed<AsignacionConNombre | null>(() => {
    const id = this.seleccion().asignacionId;
    if (id === null || !this.oferta.hasValue()) return null;
    return this.oferta.value().asignaciones.find((a) => a.id === id) ?? null;
  });

  private readonly periodoManual = signal<number | null>(null);
  /**
   * Manda el año de la asignación elegida; si no hay, el que se eligió a mano o, por defecto,
   * el más reciente con asignaciones (o el más reciente, si ninguno tiene).
   */
  protected readonly periodoId = computed<number | null>(() => {
    const asignacion = this.asignacion();
    if (asignacion) return asignacion.periodoAcademicoId;
    if (!this.oferta.hasValue()) return null;
    const { periodos, asignaciones } = this.oferta.value();
    const manual = this.periodoManual();
    if (manual !== null && periodos.some((p) => p.id === manual)) return manual;
    const conAsignaciones = periodos.find((p) => asignaciones.some((a) => a.periodoAcademicoId === p.id));
    return (conAsignaciones ?? periodos[0])?.id ?? null;
  });

  protected readonly asignacionesDelPeriodo = computed(() => this.asignacionesDe(this.periodoId()));

  /** Todos los subperiodos del año (abiertos y cerrados), por fecha de inicio. Cambiar de asignación en el mismo año no los vuelve a pedir. */
  protected readonly subperiodos = rxResource({
    params: () => this.asignacion()?.periodoAcademicoId,
    stream: ({ params }) => this.academico.subperiodos(params).pipe(map(ordenarSubperiodos)),
  });

  /** El subperiodo de la URL, si es del año de la asignación. */
  protected readonly subperiodo = computed<SubperiodoAcademico | null>(() => {
    const id = this.seleccion().subperiodoId;
    if (id === null || !this.subperiodos.hasValue()) return null;
    return this.subperiodos.value().find((s) => s.id === id) ?? null;
  });

  /** Solo con asignación y subperiodo ya validados. */
  protected readonly evaluaciones = rxResource({
    params: (): FiltroEvaluaciones | undefined => {
      const asignacion = this.asignacion();
      const subperiodo = this.subperiodo();
      if (asignacion === null || subperiodo === null) return undefined;
      return { asignacionDocenteId: asignacion.id, subperiodoAcademicoId: subperiodo.id };
    },
    stream: ({ params }) => this.notas.evaluaciones(params),
  });

  protected readonly suma = computed(() =>
    this.evaluaciones.hasValue() ? sumaPonderaciones(this.evaluaciones.value()) : 0,
  );

  /** Solo en un subperiodo ABIERTO se pueden crear evaluaciones. */
  protected readonly abierto = computed(() => this.subperiodo()?.estado === 'ABIERTO');

  protected readonly paramsNueva = computed(() =>
    aQueryParams(this.asignacion()?.id ?? null, this.subperiodo()?.id ?? null),
  );

  /** Aviso que deja otra página al volver aquí ("Evaluación guardada"). */
  protected readonly aviso = signal<string | null>(null);

  protected readonly filasEsqueleto = FILAS_ESQUELETO;
  protected readonly formatearFecha = formatearFecha;
  protected readonly porcentaje = porcentaje;
  protected readonly textoSuma = textoSuma;

  constructor() {
    // La región `aria-live` ya está en la página cuando llega el texto: así el lector lo anuncia.
    const aviso = this.router.currentNavigation()?.extras.state?.['aviso'];
    if (typeof aviso === 'string') {
      afterNextRender(() => {
        this.aviso.set(aviso);
        this.olvidarAvisoDelHistorial();
      });
    }

    // Asignación: sin una válida en la URL se elige la primera del año. Sin asignaciones, la URL queda vacía.
    effect(() => {
      const seleccion = this.seleccion();
      if (!this.oferta.hasValue()) return;
      const actual = aQueryParams(seleccion.asignacionId, seleccion.subperiodoId);

      let destino: Params;
      if (this.asignacion() !== null) {
        destino = actual;
      } else {
        const primera = this.asignacionesDelPeriodo()[0];
        // El subperiodo se conserva: el efecto siguiente lo valida contra el año de la asignación.
        destino = primera ? aQueryParams(primera.id, seleccion.subperiodoId) : {};
      }
      if (seleccion.corregir || !mismosParams(actual, destino)) untracked(() => this.navegar(destino, true));
    });

    // Subperiodo: sin uno válido del año se elige el de hoy, luego el primero ABIERTO, luego el último.
    effect(() => {
      const seleccion = this.seleccion();
      const asignacion = this.asignacion();
      if (asignacion === null || seleccion.corregir) return;
      if (this.subperiodos.isLoading() || !this.subperiodos.hasValue() || this.subperiodo() !== null) return;

      const destino = subperiodoPorDefecto(this.subperiodos.value(), hoyIso())?.id ?? null;
      if (destino === seleccion.subperiodoId) return;
      untracked(() => this.navegar(aQueryParams(asignacion.id, destino), true));
    });
  }

  protected alCambiarPeriodo(valor: string): void {
    const periodoId = Number(valor);
    this.periodoManual.set(periodoId);
    const primera = this.asignacionesDe(periodoId)[0];
    this.navegar(primera ? aQueryParams(primera.id, null) : {});
  }

  /** En el mismo año se conserva el subperiodo; en otro, se aplica la regla por defecto. */
  protected alCambiarAsignacion(valor: string): void {
    if (!this.oferta.hasValue()) return;
    const nueva = this.oferta.value().asignaciones.find((a) => a.id === Number(valor));
    if (!nueva) return;
    const mismoAnio = nueva.periodoAcademicoId === this.asignacion()?.periodoAcademicoId;
    this.navegar(aQueryParams(nueva.id, mismoAnio ? (this.subperiodo()?.id ?? null) : null));
  }

  protected alCambiarSubperiodo(valor: string): void {
    const asignacion = this.asignacion();
    if (asignacion) this.navegar(aQueryParams(asignacion.id, Number(valor)));
  }

  private asignacionesDe(periodoId: number | null): AsignacionConNombre[] {
    if (periodoId === null || !this.oferta.hasValue()) return [];
    return this.oferta.value().asignaciones.filter((a) => a.periodoAcademicoId === periodoId);
  }

  /**
   * El router guarda el `state` de la navegación en la entrada del historial y lo vuelve a entregar al recargar
   * o al volver con Atrás. Se quita para que el aviso aparezca una sola vez.
   */
  private olvidarAvisoDelHistorial(): void {
    const estado = this.location.getState();
    if (estado === null || typeof estado !== 'object' || !('aviso' in estado)) return;
    const resto: Record<string, unknown> = { ...estado };
    delete resto['aviso'];
    this.location.replaceState(this.location.path(true), '', resto);
  }

  private navegar(queryParams: Params, replaceUrl = false): void {
    // El aviso habla de lo que pasó al llegar: cualquier acción siguiente lo quita.
    this.aviso.set(null);
    void this.router.navigate([], { relativeTo: this.ruta, queryParams, replaceUrl });
  }
}

/** `aQueryParams` siempre arma las claves en el mismo orden. */
function mismosParams(a: Params, b: Params): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
