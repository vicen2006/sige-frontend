import { CdkTrapFocus } from '@angular/cdk/a11y';
import {
  createBlockScrollStrategy,
  createGlobalPositionStrategy,
  createOverlayRef,
  OverlayRef,
} from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  TemplateRef,
  untracked,
  viewChild,
  ViewContainerRef,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { filter, Subscription } from 'rxjs';
import { Anotacion } from '../../../core/anotaciones/anotaciones.models';
import { AnotacionesService } from '../../../core/anotaciones/anotaciones.service';
import { EstadoCarga } from '../../../shared/estado-carga/estado-carga';
import { EstadoError } from '../../../shared/estado-error/estado-error';
import { PersonaNombre } from '../../../shared/persona-nombre/persona-nombre';
import {
  esGravedadAlta,
  ETIQUETA_CATEGORIA,
  ETIQUETA_ESTADO,
  ETIQUETA_GRAVEDAD,
  formatearFechaHora,
} from '../anotaciones.formato';

let siguienteId = 0;

/**
 * Panel lateral con el detalle de una anotación, en solo lectura. Se abre mientras `anotacionId` no sea
 * nulo (lo dice la URL) y avisa `cerrar` (Cerrar, Escape, clic fuera): quien lo usa quita `anotacion` de la
 * URL y devuelve el foco.
 *
 * Si la anotación viene en `cargada` (está en la página de la tabla), se usa esa; si no, se pide por id.
 */
@Component({
  selector: 'app-detalle-anotacion',
  imports: [CdkTrapFocus, EstadoCarga, EstadoError, PersonaNombre],
  templateUrl: './detalle-anotacion.html',
  styleUrl: './detalle-anotacion.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DetalleAnotacion {
  private readonly servicio = inject(AnotacionesService);
  private readonly injector = inject(Injector);
  private readonly vcr = inject(ViewContainerRef);

  readonly anotacionId = input.required<number | null>();
  readonly cargada = input<Anotacion | undefined>();
  readonly cerrar = output<void>();
  readonly verEstudiante = output<number>();

  private readonly plantilla = viewChild.required<TemplateRef<unknown>>('plantilla');
  private readonly contenedor = viewChild<ElementRef<HTMLElement>>('contenedor');
  private overlay: OverlayRef | null = null;
  private suscripciones: Subscription | null = null;

  protected readonly idTitulo = `detalle-anotacion-titulo-${siguienteId++}`;

  private readonly pedida = rxResource({
    params: () => {
      const id = this.anotacionId();
      return id !== null && this.cargada() === undefined ? id : undefined;
    },
    stream: ({ params }) => this.servicio.obtener(params),
  });

  protected readonly anotacion = computed(() => {
    const cargada = this.cargada();
    if (cargada !== undefined) return cargada;
    return this.pedida.hasValue() ? this.pedida.value() : undefined;
  });
  protected readonly cargando = computed(() => this.cargada() === undefined && this.pedida.isLoading());
  protected readonly error = computed(() => (this.cargada() === undefined ? this.pedida.error() : undefined));
  protected readonly noEncontrada = computed(() => {
    const error = this.error();
    return error instanceof HttpErrorResponse && error.status === 404;
  });

  protected readonly categoria = ETIQUETA_CATEGORIA;
  protected readonly gravedad = ETIQUETA_GRAVEDAD;
  protected readonly estado = ETIQUETA_ESTADO;
  protected readonly esGravedadAlta = esGravedadAlta;
  protected readonly formatearFecha = formatearFechaHora;

  constructor() {
    effect(() => {
      const abierto = this.anotacionId() !== null;
      untracked(() => (abierto ? this.abrir() : this.desmontar()));
    });
    inject(DestroyRef).onDestroy(() => {
      this.desmontar();
      this.overlay?.dispose();
    });
  }

  protected reintentar(): void {
    this.pedida.reload();
  }

  private abrir(): void {
    const overlay = (this.overlay ??= createOverlayRef(this.injector, {
      // Anclado a la derecha y a toda la altura; en móvil el ancho máximo excede la pantalla: queda completa.
      positionStrategy: createGlobalPositionStrategy(this.injector).top('0').right('0'),
      scrollStrategy: createBlockScrollStrategy(this.injector),
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      width: '100%',
      maxWidth: '32rem',
      height: '100%',
    }));
    if (overlay.hasAttached()) return;

    overlay.attach(new TemplatePortal(this.plantilla(), this.vcr));
    this.suscripciones = new Subscription();
    this.suscripciones.add(overlay.backdropClick().subscribe(() => this.cerrar.emit()));
    this.suscripciones.add(
      overlay
        .keydownEvents()
        .pipe(filter((e) => e.key === 'Escape' && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey))
        .subscribe((e) => {
          e.preventDefault();
          this.cerrar.emit();
        }),
    );
    // El foco entra al panel: así el lector anuncia el diálogo y el teclado sigue desde ahí.
    afterNextRender(() => this.contenedor()?.nativeElement.focus(), { injector: this.injector });
  }

  private desmontar(): void {
    this.suscripciones?.unsubscribe();
    this.suscripciones = null;
    if (this.overlay?.hasAttached()) this.overlay.detach();
  }
}
