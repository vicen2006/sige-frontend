import { NgTemplateOutlet } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, Observable, of, switchMap, tap, throwError } from 'rxjs';
import { AsignacionConNombre, Matricula, SubperiodoAcademico } from '../../../core/academico/academico.models';
import { AcademicoService } from '../../../core/academico/academico.service';
import { AuthService } from '../../../core/auth/sesion/auth.service';
import { describirError } from '../../../core/http/mensaje-error';
import { avisarAlRecargar, ConCambiosSinGuardar } from '../../../core/navegacion/salida-sin-guardar.guard';
import { Calificacion, Evaluacion, NOTA_APROBACION } from '../../../core/notas/notas.models';
import { NotasService } from '../../../core/notas/notas.service';
import { Pantalla } from '../../../core/layout/pantalla';
import { PersonasService } from '../../../core/personas/personas.service';
import { EstadoCarga } from '../../../shared/estado-carga/estado-carga';
import { EstadoError } from '../../../shared/estado-error/estado-error';
import { EstadoVacio } from '../../../shared/estado-vacio/estado-vacio';
import { formatearFecha } from '../../../shared/fecha-corta';
import { crearLimitador } from '../../../shared/limitar-concurrencia';
import { formatearNota } from '../../../shared/nota';
import { cargarOfertaAsignaciones } from '../oferta-asignaciones';
import { aQueryParams, enteroPositivo, leerSeleccion } from '../seleccion-url';
import { porcentaje } from '../suma-ponderaciones';
import {
  armarCambios,
  bajoAprobacion,
  escribirEnFila,
  filaCambiada,
  filaPendiente,
  marcarFallida,
  marcarGuardada,
  OperacionCalificacion,
  resolverConflicto,
  restaurarFila,
  salirDeFila,
  textoCambios,
  textoEstado,
  textoResultado,
  textoRevisar,
  tomarDelServidor,
} from './cambios-calificacion';
import { armarFilas, FilaCalificacion, NotaSinMatricula } from './filas-calificacion';
import { NombreEstudiante } from './nombre-estudiante/nombre-estudiante';
import { NombresEstudiantes } from './nombres-estudiantes';

const FILAS_ESQUELETO = 8;
/** Máximo de cadenas de nombre a la vez (cada una son 3 llamadas). */
const MAXIMO_NOMBRES_A_LA_VEZ = 4;
/** No hay endpoint por lote: una petición por estudiante, máximo 4 a la vez. */
const MAXIMO_GUARDADOS_A_LA_VEZ = 4;

const MENSAJE_SIN_CAMBIOS = 'No hay notas nuevas ni modificadas';

/** Todo lo que la pantalla necesita, ya validado: la evaluación es de una asignación ofrecida al docente. */
export interface DatosCalificaciones {
  evaluacion: Evaluacion;
  asignacion: AsignacionConNombre;
  subperiodo: SubperiodoAcademico;
  matriculas: Matricula[];
  calificaciones: Calificacion[];
}

type Carga = { tipo: 'no-encontrada' } | ({ tipo: 'lista' } & DatosCalificaciones);

const NO_ENCONTRADA: Carga = { tipo: 'no-encontrada' };

/** Un 404 de la evaluación no es un error de carga: es "no encontrada". */
function evaluacionONula(notas: NotasService, id: number): Observable<Evaluacion | null> {
  return notas.evaluacion(id).pipe(
    catchError((error: unknown) =>
      error instanceof HttpErrorResponse && error.status === 404 ? of(null) : throwError(() => error),
    ),
  );
}

/**
 * Primero, en paralelo, la evaluación y la oferta del docente; si la asignación no se le ofrece, no se encontró.
 * Luego, en paralelo, los subperiodos del año (el de la evaluación debe estar ahí), las matrículas ACTIVA del
 * curso y las notas de la evaluación.
 */
function cargar(
  academico: AcademicoService,
  notas: NotasService,
  docentePersonaRolId: number,
  evaluacionId: number | null,
): Observable<Carga> {
  if (evaluacionId === null) return of(NO_ENCONTRADA);

  return forkJoin({
    evaluacion: evaluacionONula(notas, evaluacionId),
    oferta: cargarOfertaAsignaciones(academico, docentePersonaRolId),
  }).pipe(
    switchMap(({ evaluacion, oferta }) => {
      const asignacion = evaluacion && oferta.asignaciones.find((a) => a.id === evaluacion.asignacionDocenteId);
      if (!evaluacion || !asignacion) return of(NO_ENCONTRADA);

      return forkJoin({
        subperiodos: academico.subperiodos(asignacion.periodoAcademicoId),
        matriculas: academico.matriculas(asignacion.cursoId, 'ACTIVA'),
        calificaciones: notas.calificaciones(evaluacion.id),
      }).pipe(
        map(({ subperiodos, matriculas, calificaciones }): Carga => {
          const subperiodo = subperiodos.find((s) => s.id === evaluacion.subperiodoAcademicoId);
          if (!subperiodo) return NO_ENCONTRADA;
          return { tipo: 'lista', evaluacion, asignacion, subperiodo, matriculas, calificaciones };
        }),
      );
    }),
  );
}

/**
 * Notas de una evaluación (DOCENTE). La evaluación es el recurso (`/evaluaciones/:evaluacionId/calificaciones`);
 * `asignacion` y `subperiodo` en la URL solo sirven para volver a la lista y mandan los de la evaluación.
 * Escritorio: tabla densa. Móvil: una fila por estudiante. Los estudiantes van en el orden de las matrículas.
 * Los nombres se piden todos al cargar (máximo 4 cadenas a la vez, caché de SPEC 07): con campos
 * deshabilitados hasta tener el nombre, pedir solo los visibles haría que Tab y Enter se salten filas.
 */
@Component({
  selector: 'app-calificaciones-evaluacion',
  imports: [EstadoCarga, EstadoError, EstadoVacio, NgTemplateOutlet, NombreEstudiante, RouterLink],
  templateUrl: './calificaciones-evaluacion.html',
  styleUrl: './calificaciones-evaluacion.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalificacionesEvaluacion implements ConCambiosSinGuardar {
  private readonly academico = inject(AcademicoService);
  private readonly notas = inject(NotasService);
  private readonly auth = inject(AuthService);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly esEscritorio = inject(Pantalla).esEscritorio;
  protected readonly nombres = new NombresEstudiantes(
    inject(PersonasService),
    crearLimitador(MAXIMO_NOMBRES_A_LA_VEZ),
  );

  private readonly evaluacionId = toSignal(
    this.ruta.paramMap.pipe(map((params) => enteroPositivo(params.get('evaluacionId')))),
    { requireSync: true },
  );
  private readonly seleccion = toSignal(this.ruta.queryParamMap.pipe(map(leerSeleccion)), { requireSync: true });

  /** Solo depende de la evaluación y del rol: corregir los query params no vuelve a cargar. */
  protected readonly carga = rxResource({
    params: () => {
      const docente = this.auth.personaRolActivo();
      return docente === null ? undefined : { docente, evaluacionId: this.evaluacionId() };
    },
    stream: ({ params }) => cargar(this.academico, this.notas, params.docente, params.evaluacionId),
  });

  protected readonly datos = computed<DatosCalificaciones | null>(() => {
    if (!this.carga.hasValue()) return null;
    const carga = this.carga.value();
    return carga.tipo === 'lista' ? carga : null;
  });

  protected readonly noEncontrada = computed(
    () => this.carga.hasValue() && this.carga.value().tipo === 'no-encontrada',
  );

  /** "Matemática · 1° Medio A · 1er semestre · 15-04-2026 · 30 %", en partes que no se cortan por dentro. */
  protected readonly detalle = computed<string[]>(() => {
    const datos = this.datos();
    if (datos === null) return [];
    const { asignacion, subperiodo, evaluacion } = datos;
    return [asignacion.nombre, subperiodo.nombre, formatearFecha(evaluacion.fecha), porcentaje(evaluacion.ponderacion)];
  });

  protected readonly paramsVolver = computed(() => {
    const datos = this.datos();
    return datos ? aQueryParams(datos.asignacion.id, datos.subperiodo.id) : {};
  });

  private readonly armadas = computed(() => {
    const datos = this.datos();
    return datos ? armarFilas(datos.matriculas, datos.calificaciones) : { filas: [], sinMatricula: [] };
  });

  /** Una fila por matrícula ACTIVA, en su orden. Se rearma con cada carga. */
  protected readonly filas = linkedSignal<FilaCalificacion[]>(() => this.armadas().filas);

  /** Notas de estudiantes sin matrícula ACTIVA en el curso: solo lectura. */
  protected readonly sinMatricula = computed<NotaSinMatricula[]>(() => this.armadas().sinMatricula);

  /** El subperiodo puede pasar a CERRADO sin recargar la página (lo cierra un DIRECTIVO mientras se guarda). */
  protected readonly subperiodo = linkedSignal(() => this.datos()?.subperiodo ?? null);
  protected readonly cerrado = computed(() => this.subperiodo()?.estado === 'CERRADO');

  /** "28 de 40 estudiantes con nota" */
  protected readonly progreso = computed(() => {
    const filas = this.filas();
    const conNota = filas.filter((f) => f.guardada !== null).length;
    return `${conNota} de ${filas.length} ${filas.length === 1 ? 'estudiante' : 'estudiantes'} con nota`;
  });

  /** "Notas de Prueba 1, Matemática · 1° Medio A" */
  protected readonly descripcionLista = computed(() => {
    const datos = this.datos();
    return datos ? `Notas de ${datos.evaluacion.nombre}, ${datos.asignacion.nombre}` : '';
  });

  protected readonly cambiosPendientes = computed(() => this.filas().filter(filaPendiente).length);

  protected readonly guardando = signal(false);
  /** Lo que pasó al guardar ("Se guardaron 38 notas"), en la región `aria-live`. */
  protected readonly aviso = signal<string | null>(null);
  /** "Revisa 2 notas antes de guardar": se anuncia como alerta. */
  protected readonly resumenErrores = signal<string | null>(null);
  protected readonly textoCambios = computed(() => textoCambios(this.cambiosPendientes()));

  protected readonly filasEsqueleto = FILAS_ESQUELETO;
  protected readonly formatearNota = formatearNota;
  protected readonly bajoAprobacion = bajoAprobacion;
  protected readonly textoEstado = textoEstado;
  protected readonly textoNotaAprobacion = `Bajo ${formatearNota(NOTA_APROBACION)}`;

  constructor() {
    this.destroyRef.onDestroy(() => this.nombres.cancelar());
    avisarAlRecargar(() => this.tieneCambiosSinGuardar());

    // Todos los nombres de cada carga, en orden de matrícula y luego los de las notas sin matrícula.
    // Depende de la carga, no de las filas: editar una nota no vuelve a pedir nombres.
    effect(() => {
      const { filas, sinMatricula } = this.armadas();
      const ids = [...filas.map((f) => f.estudianteId), ...sinMatricula.map((n) => n.estudianteId)];
      untracked(() => this.nombres.cargar(ids));
    });

    // Los query params se corrigen con los de la evaluación, sin dejar la URL anterior en el historial.
    effect(() => {
      const seleccion = this.seleccion();
      const datos = this.datos();
      if (datos === null) return;
      const correcta =
        !seleccion.corregir &&
        seleccion.asignacionId === datos.asignacion.id &&
        seleccion.subperiodoId === datos.subperiodo.id;
      if (correcta) return;
      untracked(
        () =>
          void this.router.navigate([], {
            relativeTo: this.ruta,
            queryParams: aQueryParams(datos.asignacion.id, datos.subperiodo.id),
            replaceUrl: true,
          }),
      );
    });
  }

  /** Filas cambiadas o con error. En modo CERRADO ya no hay nada que se pueda guardar. */
  tieneCambiosSinGuardar(): boolean {
    return !this.cerrado() && this.cambiosPendientes() > 0;
  }

  /**
   * Valida todas las filas cambiadas; con alguna inválida no envía ninguna. Si no, POST para las nuevas y PATCH
   * para las que ya tienen nota, máximo 4 a la vez. Cada fila muestra su resultado y al terminar se vuelven a
   * pedir las notas (ids nuevos, 409) y, si hubo un 422, los subperiodos (pudo cerrarse mientras tanto).
   */
  protected guardar(): void {
    const datos = this.datos();
    if (this.guardando() || datos === null || this.cerrado()) return;
    this.aviso.set(null);
    this.resumenErrores.set(null);

    this.filas.update((filas) => filas.map((f) => (filaCambiada(f) ? salirDeFila(f) : f)));
    const cambios = armarCambios(datos.evaluacion.id, this.filas());
    if (cambios.tipo === 'invalidas') {
      this.resumenErrores.set(textoRevisar(cambios.errores.length));
      this.host.nativeElement.querySelector<HTMLInputElement>(`#nota-${cambios.errores[0].estudianteId}`)?.focus();
      return;
    }
    if (cambios.operaciones.length === 0) {
      this.aviso.set(MENSAJE_SIN_CAMBIOS);
      return;
    }

    const enviadas = new Set(cambios.operaciones.map((op) => op.estudianteId));
    this.guardando.set(true);
    this.filas.update((filas) =>
      filas.map((f): FilaCalificacion => (enviadas.has(f.estudianteId) ? { ...f, estado: 'guardando' } : f)),
    );

    const limitador = crearLimitador(MAXIMO_GUARDADOS_A_LA_VEZ);
    /** 409 por estudiante: se resuelven al recargar las notas. */
    const conflictos = new Map<number, unknown>();
    let fallidas = 0;
    let hubo422 = false;

    const envios = cambios.operaciones.map((op) =>
      limitador.limitar(this.enviar(op)).pipe(
        tap((calificacionId) => {
          const resultado = op.tipo === 'crear' ? op.datos.resultado : op.resultado;
          this.actualizarFila(op.estudianteId, (f) => marcarGuardada(f, calificacionId, resultado));
        }),
        catchError((error: unknown) => {
          const status = error instanceof HttpErrorResponse ? error.status : null;
          if (op.tipo === 'crear' && status === 409) conflictos.set(op.estudianteId, error);
          else {
            fallidas++;
            if (status === 422) hubo422 = true;
            this.actualizarFila(op.estudianteId, (f) => marcarFallida(f, describirError(error).mensaje));
          }
          return of(null);
        }),
      ),
    );

    forkJoin(envios)
      .pipe(
        switchMap(() =>
          forkJoin({
            calificaciones: this.notas.calificaciones(datos.evaluacion.id).pipe(catchError(() => of(null))),
            subperiodos: hubo422
              ? this.academico.subperiodos(datos.asignacion.periodoAcademicoId).pipe(catchError(() => of(null)))
              : of(null),
          }),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ calificaciones, subperiodos }) => {
        this.alTerminarGuardado(enviadas, conflictos, calificaciones, subperiodos);
        this.guardando.set(false);
        this.aviso.set(textoResultado(enviadas.size - fallidas - conflictos.size, fallidas + conflictos.size));
      });
  }

  /** Los 409 toman la nota del servidor; el resto solo su id. Un subperiodo que se cerró pasa a modo CERRADO. */
  private alTerminarGuardado(
    enviadas: ReadonlySet<number>,
    conflictos: ReadonlyMap<number, unknown>,
    calificaciones: Calificacion[] | null,
    subperiodos: SubperiodoAcademico[] | null,
  ): void {
    const servidor = new Map((calificaciones ?? []).map((c) => [c.estudianteId, c]));
    this.filas.update((filas) =>
      filas.map((f) => {
        if (!enviadas.has(f.estudianteId)) return f;
        const deServidor = servidor.get(f.estudianteId);
        if (!conflictos.has(f.estudianteId)) return tomarDelServidor(f, deServidor);
        // Sin la nota del servidor (falló la recarga) se muestra el mensaje del 409 tal cual.
        return deServidor
          ? resolverConflicto(f, deServidor)
          : marcarFallida(f, describirError(conflictos.get(f.estudianteId)).mensaje);
      }),
    );

    const actual = this.subperiodo();
    const nuevo = subperiodos?.find((s) => s.id === actual?.id);
    if (nuevo?.estado !== 'CERRADO') return;
    this.subperiodo.set(nuevo);
    // Sin campos ya no se pueden corregir: las filas fallidas vuelven a su nota guardada y conservan el mensaje.
    this.filas.update((filas) =>
      filas.map((f): FilaCalificacion => (f.error === null ? f : { ...restaurarFila(f), estado: 'error', error: f.error })),
    );
  }

  private enviar(op: OperacionCalificacion): Observable<number> {
    return op.tipo === 'crear'
      ? this.notas.crearCalificacion(op.datos).pipe(map((c) => c.id))
      : this.notas.modificarCalificacion(op.calificacionId, op.resultado).pipe(map(() => op.calificacionId));
  }

  /** Mientras guarda los campos son de solo lectura: nada cambia las filas hasta tener los resultados. */
  protected alEscribir(estudianteId: number, texto: string): void {
    if (this.guardando()) return;
    this.actualizarFila(estudianteId, (fila) => escribirEnFila(fila, texto));
  }

  protected alSalir(estudianteId: number): void {
    if (this.guardando()) return;
    this.actualizarFila(estudianteId, salirDeFila);
  }

  /**
   * Enter: nota del estudiante siguiente (en la última, "Guardar"). Shift+Enter: la anterior.
   * Escape: vuelve a la nota guardada. Enter nunca guarda. Los campos deshabilitados se saltan.
   */
  protected alTeclear(evento: KeyboardEvent, estudianteId: number): void {
    if (evento.key === 'Escape') {
      evento.preventDefault();
      if (this.guardando()) return;
      this.actualizarFila(estudianteId, restaurarFila);
      return;
    }
    if (evento.key !== 'Enter') return;
    evento.preventDefault();

    const campos = Array.from(this.host.nativeElement.querySelectorAll<HTMLInputElement>('input.nota:not(:disabled)'));
    const actual = campos.indexOf(evento.target as HTMLInputElement);
    if (evento.shiftKey) {
      campos[actual - 1]?.focus();
      return;
    }
    const siguiente: HTMLElement | null =
      campos[actual + 1] ?? this.host.nativeElement.querySelector<HTMLButtonElement>('button.guardar');
    siguiente?.focus();
  }

  /** `aria-describedby` del campo: el error de la fila y la marca "Bajo 4,0", si están a la vista. */
  protected describir(fila: FilaCalificacion, bajo: boolean): string | null {
    const ids = [
      fila.error !== null ? `error-nota-${fila.estudianteId}` : null,
      bajo ? `bajo-${fila.estudianteId}` : null,
    ].filter((id) => id !== null);
    return ids.length > 0 ? ids.join(' ') : null;
  }

  private actualizarFila(estudianteId: number, cambio: (fila: FilaCalificacion) => FilaCalificacion): void {
    this.filas.update((filas) => filas.map((f) => (f.estudianteId === estudianteId ? cambio(f) : f)));
  }
}
