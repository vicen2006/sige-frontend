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
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { map, startWith } from 'rxjs';
import { CursoConNombre } from '../../../core/academico/academico.models';
import {
  CategoriaAnotacion,
  GravedadAnotacion,
  MAX_DESCRIPCION,
} from '../../../core/anotaciones/anotaciones.models';
import { AnotacionesService } from '../../../core/anotaciones/anotaciones.service';
import { describirError } from '../../../core/http/mensaje-error';
import { avisarAlRecargar, ConCambiosSinGuardar } from '../../../core/navegacion/salida-sin-guardar.guard';
import { PersonaNombre } from '../../../shared/persona-nombre/persona-nombre';
import { ETIQUETA_CATEGORIA, ETIQUETA_GRAVEDAD } from '../anotaciones.formato';
import { aQueryParams, leerEleccion } from '../eleccion-url';
import { CorreccionEleccion, ElegirEstudiante } from '../elegir-estudiante/elegir-estudiante';

/** Desde aquí quedan pocos caracteres: el contador se anuncia al cambiar. */
const AVISAR_DESDE_RESTANTES = 100;

/** Navegación al historial tras guardar: el historial muestra este aviso. */
export const AVISO_ANOTACION_GUARDADA = 'Anotación guardada';

function noVacio(control: AbstractControl<string>): ValidationErrors | null {
  return control.value.trim().length === 0 ? { required: true } : null;
}

type Campo = 'estudiante' | 'categoria' | 'gravedad' | 'descripcion';

/**
 * Formulario para registrar una anotación (DOCENTE e INSPECTOR). Una columna en todos los tamaños.
 * El estudiante llega por URL (`curso`, `estudiante`) o se elige aquí; el autor es siempre el rol activo
 * (lo pone `AnotacionesService`). No se guarda solo y protege la salida con cambios sin guardar.
 */
@Component({
  selector: 'app-nueva-anotacion',
  imports: [ElegirEstudiante, PersonaNombre, ReactiveFormsModule],
  templateUrl: './nueva-anotacion.html',
  styleUrl: './nueva-anotacion.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NuevaAnotacion implements ConCambiosSinGuardar {
  private readonly servicio = inject(AnotacionesService);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly campoDescripcion = viewChild.required<ElementRef<HTMLTextAreaElement>>('descripcion');

  private readonly eleccion = toSignal(this.ruta.queryParamMap.pipe(map(leerEleccion)), { requireSync: true });
  protected readonly cursoId = computed(() => this.eleccion().cursoId);
  protected readonly estudianteUrl = computed(() => this.eleccion().estudianteId);
  /** El curso validado por `ElegirEstudiante`, con su nombre. */
  protected readonly curso = signal<CursoConNombre | null>(null);
  /** "Cambiar" muestra el selector aunque ya haya un estudiante elegido. */
  protected readonly cambiandoEstudiante = signal(false);
  protected readonly mostrarSelector = computed(() => this.estudianteUrl() === null || this.cambiandoEstudiante());

  protected readonly formulario = new FormGroup({
    estudianteId: new FormControl<number | null>(null, Validators.required),
    categoria: new FormControl<CategoriaAnotacion | null>(null, Validators.required),
    gravedad: new FormControl<GravedadAnotacion | null>(null),
    descripcion: new FormControl('', {
      nonNullable: true,
      validators: [noVacio, Validators.maxLength(MAX_DESCRIPCION)],
    }),
  });

  private readonly valor = toSignal(
    this.formulario.valueChanges.pipe(
      startWith(null),
      map(() => this.formulario.getRawValue()),
    ),
    { requireSync: true },
  );
  protected readonly esNegativa = computed(() => this.valor().categoria === 'NEGATIVA');
  protected readonly largo = computed(() => this.valor().descripcion.length);
  protected readonly avisarContador = computed(() => MAX_DESCRIPCION - this.largo() <= AVISAR_DESDE_RESTANTES);

  protected readonly intentado = signal(false);
  protected readonly guardando = signal(false);
  protected readonly errorGuardar = signal<unknown>(null);
  protected readonly mensajeErrorGuardar = computed(() => {
    const error = this.errorGuardar();
    return error === null ? null : describirError(error).mensaje;
  });
  private guardada = false;

  protected readonly categorias = Object.entries(ETIQUETA_CATEGORIA) as [CategoriaAnotacion, string][];
  protected readonly gravedades = Object.entries(ETIQUETA_GRAVEDAD) as [GravedadAnotacion, string][];
  protected readonly maximo = MAX_DESCRIPCION;

  constructor() {
    avisarAlRecargar(() => this.tieneCambiosSinGuardar());

    // El estudiante del formulario sigue a la URL (llega preelegido o se elige con el selector).
    effect(() => {
      const estudianteId = this.estudianteUrl();
      untracked(() => {
        this.formulario.controls.estudianteId.setValue(estudianteId);
        if (estudianteId !== null) this.cambiandoEstudiante.set(false);
      });
    });

    // Una URL mal formada se reescribe sin dejar una entrada en el historial del navegador.
    effect(() => {
      const eleccion = this.eleccion();
      if (eleccion.corregir) untracked(() => this.navegarAqui(aQueryParams(eleccion.cursoId, eleccion.estudianteId)));
    });

    // La gravedad solo existe en NEGATIVA: ahí es obligatoria; en otra categoría se limpia.
    this.formulario.controls.categoria.valueChanges.subscribe((categoria) => {
      const gravedad = this.formulario.controls.gravedad;
      if (categoria === 'NEGATIVA') {
        gravedad.setValidators(Validators.required);
      } else {
        gravedad.clearValidators();
        gravedad.setValue(null, { emitEvent: false });
      }
      gravedad.updateValueAndValidity();
    });
  }

  /** Lo escrito o elegido en el formulario; el estudiante que llegó por URL no cuenta como cambio. */
  tieneCambiosSinGuardar(): boolean {
    if (this.guardada) return false;
    const { categoria, gravedad, descripcion } = this.formulario.getRawValue();
    return categoria !== null || gravedad !== null || descripcion.trim().length > 0;
  }

  protected invalido(campo: Campo): boolean {
    if (!this.intentado()) return false;
    switch (campo) {
      case 'estudiante': return this.formulario.controls.estudianteId.invalid;
      case 'categoria': return this.formulario.controls.categoria.invalid;
      case 'gravedad': return this.formulario.controls.gravedad.invalid;
      case 'descripcion': return this.formulario.controls.descripcion.invalid;
    }
  }

  protected descripcionMuyLarga(): boolean {
    return this.formulario.controls.descripcion.hasError('maxlength');
  }

  protected cambiarCurso(cursoId: number | null): void {
    this.navegarAqui(aQueryParams(cursoId, null));
  }

  protected elegirEstudiante(estudianteId: number): void {
    this.navegarAqui(aQueryParams(this.cursoId(), estudianteId));
  }

  protected corregir(correccion: CorreccionEleccion): void {
    this.navegarAqui(aQueryParams(correccion.cursoId, correccion.estudianteId));
  }

  protected cambiar(): void {
    this.cambiandoEstudiante.set(true);
    // El foco pasa al selector de curso, que acaba de aparecer.
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('.estudiante-campo select')?.focus(), {
      injector: this.injector,
    });
  }

  /** Vuelve al historial (del estudiante, si hay uno). El guard pregunta si hay cambios. */
  protected cancelar(): void {
    void this.router.navigate(['/anotaciones/estudiantes'], {
      queryParams: aQueryParams(this.cursoId(), this.estudianteUrl()),
    });
  }

  protected guardar(): void {
    if (this.guardando()) return;
    this.intentado.set(true);
    if (this.formulario.invalid) {
      this.enfocarPrimerInvalido();
      return;
    }

    const { estudianteId, categoria, gravedad, descripcion } = this.formulario.getRawValue();
    this.errorGuardar.set(null);
    this.guardando.set(true);
    this.servicio.crear({ estudianteId: estudianteId!, categoria: categoria!, gravedad, descripcion }).subscribe({
      next: () => {
        this.guardada = true;
        void this.router.navigate(['/anotaciones/estudiantes'], {
          queryParams: aQueryParams(this.cursoId(), estudianteId),
          state: { aviso: AVISO_ANOTACION_GUARDADA },
        });
      },
      // Lo escrito se conserva: solo se muestra el error sobre los botones.
      error: (error: unknown) => {
        this.guardando.set(false);
        this.errorGuardar.set(error);
      },
    });
  }

  private enfocarPrimerInvalido(): void {
    const { estudianteId, categoria, gravedad } = this.formulario.controls;
    const el = this.host.nativeElement;
    let destino: HTMLElement | null;
    if (estudianteId.invalid) {
      // Sin estudiante el selector está a la vista: el foco va a su primer control.
      destino = el.querySelector<HTMLElement>('.estudiante-campo select, .estudiante-campo button');
    } else if (categoria.invalid) {
      destino = el.querySelector<HTMLElement>('input[name="categoria"]');
    } else if (gravedad.invalid) {
      destino = el.querySelector<HTMLElement>('input[name="gravedad"]');
    } else {
      destino = this.campoDescripcion().nativeElement;
    }
    destino?.focus();
  }

  /** Cambios de estudiante dentro del formulario: sin entradas nuevas en el historial del navegador. */
  private navegarAqui(queryParams: Params): void {
    void this.router.navigate([], { relativeTo: this.ruta, queryParams, replaceUrl: true });
  }
}
