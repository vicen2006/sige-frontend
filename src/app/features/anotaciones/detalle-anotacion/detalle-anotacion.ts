import { CdkTrapFocus } from '@angular/cdk/a11y';
import {
  createBlockScrollStrategy,
  createGlobalPositionStrategy,
  createOverlayRef,
  OverlayRef,
} from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { Location } from '@angular/common';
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
  signal,
  TemplateRef,
  untracked,
  viewChild,
  ViewContainerRef,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { filter, Observable, of, startWith, Subscription } from 'rxjs';
import { Anotacion, MAX_DESCRIPCION } from '../../../core/anotaciones/anotaciones.models';
import { AnotacionesService } from '../../../core/anotaciones/anotaciones.service';
import { AuthService } from '../../../core/auth/sesion/auth.service';
import { describirError } from '../../../core/http/mensaje-error';
import { ConfirmacionSalida } from '../../../shared/confirmar-salida/confirmar-salida';
import { EstadoCarga } from '../../../shared/estado-carga/estado-carga';
import { EstadoError } from '../../../shared/estado-error/estado-error';
import { PersonaNombre } from '../../../shared/persona-nombre/persona-nombre';
import { ETIQUETA_CATEGORIA, formatearFechaHora } from '../anotaciones.formato';
import { DialogoAnular } from '../anular-anotacion/anular-anotacion';
import { EtiquetaEstado, EtiquetaGravedad } from '../etiquetas-anotacion';
import { puedeModificarOAnular } from '../permisos-anotacion';

/** Desde aquí quedan pocos caracteres: el contador se anuncia al cambiar. */
const AVISAR_DESDE_RESTANTES = 100;

function noVacio(control: AbstractControl<string>): ValidationErrors | null {
  return control.value.trim().length === 0 ? { required: true } : null;
}

/** Mensaje de un error al escribir: un 404 tiene texto propio; el resto, el de `describirError`. */
function mensajeDeEscritura(error: unknown): string {
  if (error instanceof HttpErrorResponse && error.status === 404) return 'No encontramos esta anotación';
  return describirError(error).mensaje;
}

let siguienteId = 0;

/**
 * Panel lateral con el detalle de una anotación. Se abre mientras `anotacionId` no sea nulo (lo dice la URL) y
 * avisa `cerrar` (Cerrar, Escape, clic fuera): quien lo usa quita `anotacion` de la URL y devuelve el foco.
 *
 * Si la anotación viene en `cargada` (está en la lista de quien lo usa), se usa esa; si no, se pide por id.
 * Después de escribir (o de un 422) se pide siempre por id, para mostrar su estado real.
 *
 * Según rol y autoría (`puedeModificarOAnular`) ofrece **Modificar descripción** y **Anular**; al terminar bien avisa
 * `actualizada` para que quien lo usa recargue su lista. Con la edición a medias, cerrar pide confirmación.
 */
@Component({
  selector: 'app-detalle-anotacion',
  imports: [CdkTrapFocus, EstadoCarga, EstadoError, EtiquetaEstado, EtiquetaGravedad, PersonaNombre, ReactiveFormsModule],
  templateUrl: './detalle-anotacion.html',
  styleUrl: './detalle-anotacion.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DetalleAnotacion {
  private readonly servicio = inject(AnotacionesService);
  private readonly auth = inject(AuthService);
  private readonly confirmacion = inject(ConfirmacionSalida);
  private readonly dialogoAnular = inject(DialogoAnular);
  private readonly location = inject(Location);
  private readonly injector = inject(Injector);
  private readonly vcr = inject(ViewContainerRef);

  readonly anotacionId = input.required<number | null>();
  readonly cargada = input<Anotacion | undefined>();
  readonly cerrar = output<void>();
  readonly verEstudiante = output<number>();
  /** La anotación cambió en el backend (descripción o anulación): quien usa el panel recarga su lista. */
  readonly actualizada = output<void>();

  private readonly plantilla = viewChild.required<TemplateRef<unknown>>('plantilla');
  private readonly contenedor = viewChild<ElementRef<HTMLElement>>('contenedor');
  private readonly campoEdicion = viewChild<ElementRef<HTMLTextAreaElement>>('edicion');
  private overlay: OverlayRef | null = null;
  private suscripciones: Subscription | null = null;

  private readonly id = siguienteId++;
  protected readonly idTitulo = `detalle-anotacion-titulo-${this.id}`;
  protected readonly idEdicion = `detalle-anotacion-edicion-${this.id}`;

  /** Tras escribir, la copia de quien usa el panel puede estar vieja: se pide por id hasta cambiar de anotación. */
  private readonly ignorarCargada = signal(false);

  private readonly pedida = rxResource({
    params: () => {
      const id = this.anotacionId();
      if (id === null) return undefined;
      return this.cargada() === undefined || this.ignorarCargada() ? id : undefined;
    },
    stream: ({ params }) => this.servicio.obtener(params),
  });

  protected readonly anotacion = computed(() => {
    const cargada = this.cargada();
    if (cargada !== undefined && !this.ignorarCargada()) return cargada;
    if (this.pedida.hasValue()) return this.pedida.value();
    // Mientras llega la versión fresca se sigue mostrando la copia: el panel no parpadea ni pierde la edición.
    return this.ignorarCargada() ? cargada : undefined;
  });
  private readonly usaPedida = computed(() => this.cargada() === undefined || this.ignorarCargada());
  protected readonly cargando = computed(() => this.usaPedida() && this.pedida.isLoading());
  protected readonly error = computed(() => (this.usaPedida() ? this.pedida.error() : undefined));
  protected readonly noEncontrada = computed(() => {
    const error = this.error();
    return error instanceof HttpErrorResponse && error.status === 404;
  });

  protected readonly puedeEditar = computed(() => {
    const anotacion = this.anotacion();
    return anotacion !== undefined && puedeModificarOAnular(anotacion, this.auth.rolActivo());
  });

  // Modificar descripción
  protected readonly editando = signal(false);
  private readonly original = signal('');
  protected readonly descripcion = new FormControl('', {
    nonNullable: true,
    validators: [noVacio, Validators.maxLength(MAX_DESCRIPCION)],
  });
  private readonly textoEdicion = toSignal(this.descripcion.valueChanges.pipe(startWith('')), { requireSync: true });
  protected readonly largo = computed(() => this.textoEdicion().length);
  protected readonly avisarContador = computed(() => MAX_DESCRIPCION - this.largo() <= AVISAR_DESDE_RESTANTES);
  protected readonly sinCambios = computed(() => this.textoEdicion().trim() === this.original().trim());
  protected readonly intentado = signal(false);
  protected readonly guardando = signal(false);
  protected readonly errorEdicion = signal<string | null>(null);
  protected readonly maximo = MAX_DESCRIPCION;

  /** Confirmación del resultado ("Descripción actualizada"), en una región `aria-live`. */
  protected readonly aviso = signal<string | null>(null);

  protected readonly categoria = ETIQUETA_CATEGORIA;
  protected readonly formatearFecha = formatearFechaHora;

  /** Un cierre por Atrás con la edición a medias: el panel sigue a la vista mientras se pregunta. */
  private preguntandoPorAtras = false;

  constructor() {
    effect(() => {
      const abierto = this.anotacionId() !== null;
      untracked(() => (abierto ? this.alAbrirse() : this.alCerrarse()));
    });
    // Otra anotación (o ninguna): todo lo de la anterior se olvida.
    let anterior: number | null = null;
    effect(() => {
      const id = this.anotacionId();
      untracked(() => {
        if (id === anterior || this.preguntandoPorAtras) return;
        anterior = id;
        this.reiniciar();
      });
    });
    inject(DestroyRef).onDestroy(() => {
      this.desmontar();
      this.overlay?.dispose();
    });
  }

  /** Hay texto en edición distinto del original. */
  tieneCambiosSinGuardar(): boolean {
    return this.editando() && !this.sinCambios();
  }

  protected reintentar(): void {
    this.pedida.reload();
  }

  /** Cerrar, Escape y clic fuera pasan por aquí. */
  protected pedirCierre(): void {
    this.confirmarSalida().subscribe((salir) => {
      if (!salir) return;
      // Sin edición pendiente: al quitar `anotacion` de la URL no se vuelve a preguntar.
      this.terminarEdicion();
      this.cerrar.emit();
    });
  }

  protected empezarEdicion(texto: string): void {
    this.original.set(texto);
    this.descripcion.setValue(texto);
    this.intentado.set(false);
    this.errorEdicion.set(null);
    this.aviso.set(null);
    this.editando.set(true);
    afterNextRender(() => this.campoEdicion()?.nativeElement.focus(), { injector: this.injector });
  }

  protected anular(id: number): void {
    this.aviso.set(null);
    this.dialogoAnular.abrir(id, () => this.volverAPedir()).subscribe((anulada) => {
      if (!anulada) return;
      this.aviso.set('Anotación anulada');
      this.volverAPedir();
      this.actualizada.emit();
      // El botón Anular desaparece (ya está ANULADA): el foco queda en el panel, no se pierde.
      afterNextRender(() => this.contenedor()?.nativeElement.focus(), { injector: this.injector });
    });
  }

  protected cancelarEdicion(): void {
    this.terminarEdicion();
  }

  protected guardarEdicion(id: number): void {
    if (this.guardando() || this.sinCambios()) return;
    this.intentado.set(true);
    if (this.descripcion.invalid) {
      this.campoEdicion()?.nativeElement.focus();
      return;
    }

    this.errorEdicion.set(null);
    this.guardando.set(true);
    this.servicio.modificar(id, this.descripcion.value).subscribe({
      next: () => {
        this.guardando.set(false);
        this.terminarEdicion();
        this.aviso.set('Descripción actualizada');
        this.volverAPedir();
        this.actualizada.emit();
      },
      // Lo escrito se conserva. Un 422 (por ejemplo, ya la anularon) vuelve a pedir la anotación.
      error: (error: unknown) => {
        this.guardando.set(false);
        this.errorEdicion.set(mensajeDeEscritura(error));
        if (error instanceof HttpErrorResponse && error.status === 422) this.volverAPedir();
      },
    });
  }

  protected descripcionMuyLarga(): boolean {
    return this.descripcion.hasError('maxlength');
  }

  protected descripcionInvalida(): boolean {
    return this.intentado() && this.descripcion.invalid;
  }

  private terminarEdicion(): void {
    this.editando.set(false);
    this.intentado.set(false);
    this.errorEdicion.set(null);
  }

  /** Pide la anotación por id aunque quien usa el panel tenga una copia (puede estar vieja). */
  private volverAPedir(): void {
    const yaSePedia = this.usaPedida();
    this.ignorarCargada.set(true);
    if (yaSePedia) this.pedida.reload();
  }

  private confirmarSalida(): Observable<boolean> {
    return this.tieneCambiosSinGuardar() ? this.confirmacion.preguntar() : of(true);
  }

  private reiniciar(): void {
    this.ignorarCargada.set(false);
    this.terminarEdicion();
    this.guardando.set(false);
    this.aviso.set(null);
  }

  private alAbrirse(): void {
    if (this.preguntandoPorAtras) return;
    this.montar();
  }

  /**
   * La URL ya perdió `anotacion` (Atrás, o quien usa el panel lo cerró). Con la edición a medias se pregunta:
   * "Seguir editando" vuelve hacia adelante en el historial y el panel sigue igual.
   */
  private alCerrarse(): void {
    if (!this.tieneCambiosSinGuardar()) {
      this.desmontar();
      return;
    }
    this.preguntandoPorAtras = true;
    this.confirmacion.preguntar().subscribe((salir) => {
      this.preguntandoPorAtras = false;
      if (salir) {
        this.reiniciar();
        if (this.anotacionId() === null) this.desmontar();
      } else {
        this.location.forward();
      }
    });
  }

  private montar(): void {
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
    this.suscripciones.add(overlay.backdropClick().subscribe(() => this.pedirCierre()));
    this.suscripciones.add(
      overlay
        .keydownEvents()
        .pipe(filter((e) => e.key === 'Escape' && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey))
        .subscribe((e) => {
          e.preventDefault();
          this.pedirCierre();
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
