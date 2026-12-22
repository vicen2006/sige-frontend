import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  linkedSignal,
  untracked,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, Observable, of, switchMap, throwError } from 'rxjs';
import { AsignacionConNombre, Matricula, SubperiodoAcademico } from '../../../core/academico/academico.models';
import { AcademicoService } from '../../../core/academico/academico.service';
import { AuthService } from '../../../core/auth/sesion/auth.service';
import { ConCambiosSinGuardar } from '../../../core/navegacion/salida-sin-guardar.guard';
import { Calificacion, Evaluacion } from '../../../core/notas/notas.models';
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
import { armarFilas, FilaCalificacion, NotaSinMatricula } from './filas-calificacion';
import { NombreEstudiante } from './nombre-estudiante/nombre-estudiante';
import { NombresEstudiantes } from './nombres-estudiantes';

const FILAS_ESQUELETO = 8;
/** Máximo de cadenas de nombre a la vez (cada una son 3 llamadas). */
const MAXIMO_NOMBRES_A_LA_VEZ = 4;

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
  imports: [EstadoCarga, EstadoError, EstadoVacio, NombreEstudiante, RouterLink],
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

  /** "Matemática · 1° Medio A · 1er semestre · 15-04-2026 · 30 %" */
  protected readonly detalle = computed(() => {
    const datos = this.datos();
    if (datos === null) return '';
    const { asignacion, subperiodo, evaluacion } = datos;
    return [asignacion.nombre, subperiodo.nombre, formatearFecha(evaluacion.fecha), porcentaje(evaluacion.ponderacion)].join(
      ' · ',
    );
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

  protected readonly filasEsqueleto = FILAS_ESQUELETO;
  protected readonly formatearNota = formatearNota;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.nombres.cancelar());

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

  tieneCambiosSinGuardar(): boolean {
    return false;
  }
}
