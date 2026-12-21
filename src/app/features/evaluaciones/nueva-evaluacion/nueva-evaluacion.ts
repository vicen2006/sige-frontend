import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { map, Observable, of, startWith, switchMap } from 'rxjs';
import { AsignacionConNombre, SubperiodoAcademico } from '../../../core/academico/academico.models';
import { AcademicoService } from '../../../core/academico/academico.service';
import { AuthService } from '../../../core/auth/sesion/auth.service';
import { describirError } from '../../../core/http/mensaje-error';
import { avisarAlRecargar, ConCambiosSinGuardar } from '../../../core/navegacion/salida-sin-guardar.guard';
import { MAX_NOMBRE_EVALUACION, PONDERACION_MAX, PONDERACION_MIN } from '../../../core/notas/notas.models';
import { NotasService } from '../../../core/notas/notas.service';
import { EstadoCarga } from '../../../shared/estado-carga/estado-carga';
import { EstadoError } from '../../../shared/estado-error/estado-error';
import { formatearFecha } from '../../../shared/fecha-corta';
import { cargarOfertaAsignaciones } from '../oferta-asignaciones';
import { aQueryParams, leerSeleccion, SeleccionUrl } from '../seleccion-url';
import { porcentaje, sumaPonderaciones } from '../suma-ponderaciones';

/** Desde aquí quedan pocos caracteres: el contador se anuncia al cambiar. */
const AVISAR_DESDE_RESTANTES = 20;

/** Navegación a la lista tras guardar: la lista muestra este aviso. */
export const AVISO_EVALUACION_GUARDADA = 'Evaluación guardada';

/** Lo que necesita el formulario antes de mostrarse, o adónde volver si la URL no sirve. */
type Preparacion =
  | { tipo: 'listo'; asignacion: AsignacionConNombre; subperiodo: SubperiodoAcademico; sumaActual: number }
  | { tipo: 'volver'; queryParams: Params };

function volver(asignacionId: number | null, subperiodoId: number | null): Preparacion {
  return { tipo: 'volver', queryParams: aQueryParams(asignacionId, subperiodoId) };
}

/**
 * Valida la URL con los mismos datos que la lista (asignación ofrecida, subperiodo de su año y ABIERTO)
 * y pide la suma actual. Lo que no sirve se descarta; lo válido se conserva para la vuelta a la lista.
 */
function preparar(
  academico: AcademicoService,
  notas: NotasService,
  docentePersonaRolId: number,
  { asignacionId, subperiodoId }: SeleccionUrl,
): Observable<Preparacion> {
  if (asignacionId === null || subperiodoId === null) return of(volver(asignacionId, subperiodoId));

  return cargarOfertaAsignaciones(academico, docentePersonaRolId).pipe(
    switchMap(({ asignaciones }) => {
      const asignacion = asignaciones.find((a) => a.id === asignacionId);
      if (!asignacion) return of(volver(null, subperiodoId));

      return academico.subperiodos(asignacion.periodoAcademicoId).pipe(
        switchMap((subperiodos) => {
          const subperiodo = subperiodos.find((s) => s.id === subperiodoId);
          if (!subperiodo) return of(volver(asignacion.id, null));
          // Un subperiodo CERRADO sigue siendo una selección válida para revisar la lista.
          if (subperiodo.estado !== 'ABIERTO') return of(volver(asignacion.id, subperiodo.id));

          return notas
            .evaluaciones({ asignacionDocenteId: asignacion.id, subperiodoAcademicoId: subperiodo.id })
            .pipe(
              map((lista): Preparacion => ({
                tipo: 'listo',
                asignacion,
                subperiodo,
                sumaActual: sumaPonderaciones(lista),
              })),
            );
        }),
      );
    }),
  );
}

function noVacio(control: AbstractControl<string>): ValidationErrors | null {
  return control.value.trim().length === 0 ? { required: true } : null;
}

/** Entero de 1 a 100 escrito como texto, o `null`: "2,5", "2.5", "1e2" o "-3" no valen. */
function leerPonderacion(texto: string): number | null {
  const valor = texto.trim();
  if (!/^\d+$/.test(valor)) return null;
  const numero = Number(valor);
  return numero >= PONDERACION_MIN && numero <= PONDERACION_MAX ? numero : null;
}

/** Vacío lo reporta `noVacio`; aquí solo la forma y el rango. */
function ponderacionValida(control: AbstractControl<string>): ValidationErrors | null {
  if (control.value.trim() === '') return null;
  return leerPonderacion(control.value) === null ? { ponderacion: true } : null;
}

/** El valor de un `input type="date"` es `AAAA-MM-DD` (o vacío): se compara como texto. */
function fechaEntre(desde: string, hasta: string) {
  return (control: AbstractControl<string>): ValidationErrors | null => {
    const fecha = control.value;
    if (fecha === '') return null;
    return fecha >= desde && fecha <= hasta ? null : { fueraDeRango: true };
  };
}

type Campo = 'nombre' | 'fecha' | 'ponderacion';

/**
 * Formulario para crear una evaluación (DOCENTE). Una columna en todos los tamaños.
 * Asignación y subperiodo llegan por la URL desde la lista y no se editan aquí ("Cambiar" vuelve a la lista).
 * El body no lleva actor. No se guarda solo y protege la salida con cambios sin guardar.
 */
@Component({
  selector: 'app-nueva-evaluacion',
  imports: [EstadoCarga, EstadoError, ReactiveFormsModule],
  templateUrl: './nueva-evaluacion.html',
  styleUrl: './nueva-evaluacion.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NuevaEvaluacion implements ConCambiosSinGuardar {
  private readonly academico = inject(AcademicoService);
  private readonly notas = inject(NotasService);
  private readonly auth = inject(AuthService);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly seleccion = toSignal(this.ruta.queryParamMap.pipe(map(leerSeleccion)), { requireSync: true });

  protected readonly preparacion = rxResource({
    params: () => {
      const docente = this.auth.personaRolActivo();
      return docente === null ? undefined : { docente, seleccion: this.seleccion() };
    },
    stream: ({ params }) => preparar(this.academico, this.notas, params.docente, params.seleccion),
  });

  /** Con la URL ya validada; `null` mientras carga, falla o vuelve a la lista. */
  protected readonly listo = computed(() => {
    if (!this.preparacion.hasValue()) return null;
    const preparacion = this.preparacion.value();
    return preparacion.tipo === 'listo' ? preparacion : null;
  });

  protected readonly formulario = new FormGroup({
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [noVacio, Validators.maxLength(MAX_NOMBRE_EVALUACION)],
    }),
    fecha: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    ponderacion: new FormControl('', { nonNullable: true, validators: [noVacio, ponderacionValida] }),
  });

  private readonly valor = toSignal(
    this.formulario.valueChanges.pipe(
      startWith(null),
      map(() => this.formulario.getRawValue()),
    ),
    { requireSync: true },
  );
  protected readonly largo = computed(() => this.valor().nombre.length);
  protected readonly avisarContador = computed(() => MAX_NOMBRE_EVALUACION - this.largo() <= AVISAR_DESDE_RESTANTES);

  /** Aviso no bloqueante: solo con una ponderación válida que deja la suma sobre 100. */
  protected readonly avisoSuma = computed(() => {
    const listo = this.listo();
    const ponderacion = leerPonderacion(this.valor().ponderacion);
    if (listo === null || ponderacion === null) return null;
    const total = listo.sumaActual + ponderacion;
    return total > 100 ? `Con esta evaluación, la suma del subperiodo queda en ${porcentaje(total)}.` : null;
  });

  protected readonly intentado = signal(false);
  protected readonly guardando = signal(false);
  protected readonly errorGuardar = signal<unknown>(null);
  protected readonly mensajeErrorGuardar = computed(() => {
    const error = this.errorGuardar();
    return error === null ? null : describirError(error).mensaje;
  });
  private guardada = false;

  protected readonly maximo = MAX_NOMBRE_EVALUACION;
  protected readonly formatearFecha = formatearFecha;

  constructor() {
    avisarAlRecargar(() => this.tieneCambiosSinGuardar());

    // Params inválidos o subperiodo CERRADO: a la lista, sin dejar esta página en el historial.
    effect(() => {
      if (!this.preparacion.hasValue()) return;
      const preparacion = this.preparacion.value();
      if (preparacion.tipo !== 'volver') return;
      untracked(
        () => void this.router.navigate(['/evaluaciones'], { queryParams: preparacion.queryParams, replaceUrl: true }),
      );
    });

    // La fecha se valida también en código: el `min`/`max` del navegador no basta.
    effect(() => {
      const listo = this.listo();
      if (listo === null) return;
      const fecha = this.formulario.controls.fecha;
      untracked(() => {
        fecha.setValidators([
          Validators.required,
          fechaEntre(listo.subperiodo.fechaInicio, listo.subperiodo.fechaTermino),
        ]);
        fecha.updateValueAndValidity();
      });
    });
  }

  /** Cualquier campo con algo escrito, mientras no se haya guardado. */
  tieneCambiosSinGuardar(): boolean {
    if (this.guardada) return false;
    const { nombre, fecha, ponderacion } = this.formulario.getRawValue();
    return nombre.trim().length > 0 || fecha !== '' || ponderacion.trim().length > 0;
  }

  protected invalido(campo: Campo): boolean {
    return this.intentado() && this.formulario.controls[campo].invalid;
  }

  protected mensajeError(campo: Campo): string {
    const { nombre, fecha, ponderacion } = this.formulario.controls;
    switch (campo) {
      case 'nombre':
        return nombre.hasError('maxlength')
          ? `El nombre no puede superar los ${MAX_NOMBRE_EVALUACION} caracteres`
          : 'Escribe un nombre';
      case 'fecha': {
        if (fecha.hasError('required')) return 'Elige una fecha';
        const subperiodo = this.listo()?.subperiodo;
        return subperiodo
          ? `La fecha debe estar entre ${formatearFecha(subperiodo.fechaInicio)} y ${formatearFecha(subperiodo.fechaTermino)}`
          : 'Elige una fecha';
      }
      case 'ponderacion':
        return ponderacion.hasError('required')
          ? 'Escribe la ponderación'
          : `La ponderación debe ser un número entero entre ${PONDERACION_MIN} y ${PONDERACION_MAX}`;
    }
  }

  /** "Cambiar" y "Cancelar" vuelven a la lista con la misma selección. El guard pregunta si hay cambios. */
  protected volverALista(): void {
    void this.router.navigate(['/evaluaciones'], {
      queryParams: aQueryParams(this.seleccion().asignacionId, this.seleccion().subperiodoId),
    });
  }

  protected guardar(): void {
    const listo = this.listo();
    if (this.guardando() || listo === null) return;
    this.intentado.set(true);
    if (this.formulario.invalid) {
      this.enfocarPrimerInvalido();
      return;
    }

    const { nombre, fecha, ponderacion } = this.formulario.getRawValue();
    this.errorGuardar.set(null);
    this.guardando.set(true);
    this.notas
      .crearEvaluacion({
        asignacionDocenteId: listo.asignacion.id,
        subperiodoAcademicoId: listo.subperiodo.id,
        nombre,
        fecha,
        ponderacion: leerPonderacion(ponderacion)!,
      })
      .subscribe({
        next: () => {
          this.guardada = true;
          void this.router.navigate(['/evaluaciones'], {
            queryParams: aQueryParams(listo.asignacion.id, listo.subperiodo.id),
            state: { aviso: AVISO_EVALUACION_GUARDADA },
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
    const primero = (['nombre', 'fecha', 'ponderacion'] as const).find((c) => this.formulario.controls[c].invalid);
    if (primero) this.host.nativeElement.querySelector<HTMLElement>(`#evaluacion-${primero}`)?.focus();
  }
}
