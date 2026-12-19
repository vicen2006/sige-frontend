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
import { CursoConNombre } from '../../../core/academico/academico.models';
import { Anotacion } from '../../../core/anotaciones/anotaciones.models';
import { AnotacionesService } from '../../../core/anotaciones/anotaciones.service';
import { Pantalla } from '../../../core/layout/pantalla';
import { EstadoCarga } from '../../../shared/estado-carga/estado-carga';
import { EstadoError } from '../../../shared/estado-error/estado-error';
import { EstadoVacio } from '../../../shared/estado-vacio/estado-vacio';
import { PersonaNombre } from '../../../shared/persona-nombre/persona-nombre';
import { ETIQUETA_CATEGORIA, formatearFechaHora } from '../anotaciones.formato';
import { DetalleAnotacion } from '../detalle-anotacion/detalle-anotacion';
import { aQueryParams, leerEleccion } from '../eleccion-url';
import { CorreccionEleccion, ElegirEstudiante } from '../elegir-estudiante/elegir-estudiante';
import { EtiquetaEstado, EtiquetaGravedad } from '../etiquetas-anotacion';

/** De la más reciente a la más antigua; a igual fecha, la de id mayor (creada después). */
function masRecientePrimero(a: Anotacion, b: Anotacion): number {
  return b.fechaCreacion.localeCompare(a.fechaCreacion) || b.id - a.id;
}

/**
 * Historial de anotaciones de un estudiante (DOCENTE e INSPECTOR). Curso, estudiante y panel viven en la URL.
 * Escritorio: selector a la izquierda e historial a la derecha. Móvil: una columna; con un estudiante elegido
 * solo se ve su historial, con "Cambiar estudiante".
 */
@Component({
  selector: 'app-historial-estudiante',
  imports: [
    DetalleAnotacion,
    ElegirEstudiante,
    EstadoCarga,
    EstadoError,
    EstadoVacio,
    EtiquetaEstado,
    EtiquetaGravedad,
    PersonaNombre,
    RouterLink,
  ],
  templateUrl: './historial-estudiante.html',
  styleUrl: './historial-estudiante.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HistorialEstudiante {
  private readonly servicio = inject(AnotacionesService);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly titulo = viewChild.required<ElementRef<HTMLHeadingElement>>('titulo');

  protected readonly esEscritorio = inject(Pantalla).esEscritorio;

  private readonly eleccion = toSignal(this.ruta.queryParamMap.pipe(map(leerEleccion)), { requireSync: true });
  protected readonly cursoId = computed(() => this.eleccion().cursoId);
  protected readonly estudianteId = computed(() => this.eleccion().estudianteId);
  protected readonly anotacionId = computed(() => this.eleccion().anotacionId);

  /** El curso validado por `ElegirEstudiante`, con su nombre para el encabezado. */
  protected readonly curso = signal<CursoConNombre | null>(null);

  protected readonly historial = rxResource({
    params: () => this.estudianteId() ?? undefined,
    stream: ({ params }) => this.servicio.porEstudiante(params).pipe(map((lista) => [...lista].sort(masRecientePrimero))),
  });

  /** Ítem que abrió el panel; `null` si se abrió desde la URL (enlace, recarga, Adelante). */
  private readonly itemQueAbrio = signal<number | null>(null);
  /** Abierta desde un ítem, el panel usa la que ya está en la lista; desde la URL la pide por id. */
  protected readonly anotacionCargada = computed(() => {
    const id = this.anotacionId();
    if (id === null || id !== this.itemQueAbrio() || !this.historial.hasValue()) return undefined;
    return this.historial.value().find((a) => a.id === id);
  });

  /** Aviso que deja otra página al volver aquí (por ejemplo, "Anotación guardada"). */
  protected readonly aviso = signal<string | null>(null);

  protected readonly paramsNueva = computed(() => aQueryParams(this.cursoId(), this.estudianteId()));
  protected readonly categoria = ETIQUETA_CATEGORIA;
  protected readonly formatearFecha = formatearFechaHora;

  constructor() {
    // La región `aria-live` ya está en la página cuando llega el texto: así el lector lo anuncia.
    const aviso = this.router.currentNavigation()?.extras.state?.['aviso'];
    if (typeof aviso === 'string') afterNextRender(() => this.aviso.set(aviso));

    // Una URL mal formada se reescribe sin dejar una entrada en el historial del navegador.
    effect(() => {
      const eleccion = this.eleccion();
      if (!eleccion.corregir) return;
      untracked(() =>
        this.navegar(aQueryParams(eleccion.cursoId, eleccion.estudianteId, eleccion.anotacionId), true),
      );
    });

    // Se cierre como se cierre el panel (Cerrar, Escape, clic fuera, Atrás), el foco vuelve al ítem que lo
    // abrió; si no hay, al título de la página.
    let abierta: number | null = null;
    effect(() => {
      const id = this.anotacionId();
      untracked(() => {
        if (abierta !== null && id === null) this.devolverFoco(abierta);
        abierta = id;
      });
    });
  }

  protected cambiarCurso(cursoId: number | null): void {
    this.navegar(aQueryParams(cursoId, null));
  }

  protected elegirEstudiante(estudianteId: number): void {
    this.navegar(aQueryParams(this.cursoId(), estudianteId));
  }

  protected corregir(correccion: CorreccionEleccion): void {
    this.navegar(aQueryParams(correccion.cursoId, correccion.estudianteId, this.anotacionId()), true);
  }

  /** Móvil: vuelve a la lista del curso. */
  protected cambiarEstudiante(): void {
    this.navegar(aQueryParams(this.cursoId(), null));
  }

  protected abrirDetalle(id: number): void {
    this.itemQueAbrio.set(id);
    this.navegar(aQueryParams(this.cursoId(), this.estudianteId(), id));
  }

  protected cerrarDetalle(): void {
    this.navegar(aQueryParams(this.cursoId(), this.estudianteId()));
  }

  private devolverFoco(cerrada: number): void {
    const item = this.itemQueAbrio() === cerrada ? cerrada : null;
    this.itemQueAbrio.set(null);
    afterNextRender(
      () => {
        const destino =
          item === null ? null : this.host.nativeElement.querySelector<HTMLElement>(`[data-anotacion="${item}"]`);
        (destino ?? this.titulo().nativeElement).focus();
      },
      { injector: this.injector },
    );
  }

  private navegar(queryParams: Params, replaceUrl = false): void {
    // El aviso habla de lo que pasó al llegar: cualquier acción siguiente lo quita.
    this.aviso.set(null);
    void this.router.navigate([], { relativeTo: this.ruta, queryParams, replaceUrl });
  }
}
