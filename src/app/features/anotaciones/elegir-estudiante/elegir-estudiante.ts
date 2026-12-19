import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { CursoConNombre } from '../../../core/academico/academico.models';
import { AcademicoService } from '../../../core/academico/academico.service';
import { AuthService } from '../../../core/auth/sesion/auth.service';
import { EstadoCarga } from '../../../shared/estado-carga/estado-carga';
import { EstadoError } from '../../../shared/estado-error/estado-error';
import { EstadoVacio } from '../../../shared/estado-vacio/estado-vacio';
import { crearLimitador } from '../../../shared/limitar-concurrencia';
import { LIMITADOR_NOMBRES, PersonaNombre } from '../../../shared/persona-nombre/persona-nombre';
import { AlEntrarEnPantalla } from './al-entrar-en-pantalla';
import { cargarOfertaCursos } from './oferta-cursos';

/** Máximo de cadenas de nombre a la vez (cada una son 3 llamadas). */
const MAXIMO_NOMBRES_A_LA_VEZ = 4;
const FILAS_ESQUELETO = 6;

/** Valores de la URL que no sirven: el padre la reescribe con estos (con `replaceUrl`). */
export interface CorreccionEleccion {
  cursoId: number | null;
  estudianteId: number | null;
}

let siguienteId = 0;

/**
 * Elegir año escolar (solo si hay más de uno abierto), curso y estudiante.
 * Controlado: `cursoId` y `estudianteId` llegan del padre (la URL) y los cambios salen como eventos.
 * Los nombres se piden solo al entrar en pantalla, con máximo 4 cadenas a la vez y la caché de SPEC 07;
 * al cambiar de curso, las filas se destruyen y sus pedidos en cola se cancelan.
 */
@Component({
  selector: 'app-elegir-estudiante',
  imports: [AlEntrarEnPantalla, EstadoCarga, EstadoError, EstadoVacio, PersonaNombre],
  templateUrl: './elegir-estudiante.html',
  styleUrl: './elegir-estudiante.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: LIMITADOR_NOMBRES, useFactory: () => crearLimitador(MAXIMO_NOMBRES_A_LA_VEZ) }],
})
export class ElegirEstudiante {
  private readonly academico = inject(AcademicoService);
  private readonly auth = inject(AuthService);

  readonly cursoId = input<number | null>(null);
  readonly estudianteId = input<number | null>(null);

  readonly cambiarCurso = output<number | null>();
  readonly elegir = output<number>();
  readonly corregir = output<CorreccionEleccion>();
  /** El curso elegido ya validado (o `null`), para que el padre muestre su nombre. */
  readonly cursoElegido = output<CursoConNombre | null>();

  protected readonly id = `elegir-estudiante-${siguienteId++}`;
  protected readonly filasEsqueleto = FILAS_ESQUELETO;

  protected readonly oferta = rxResource({
    params: () => this.auth.rolActivo() ?? undefined,
    stream: ({ params }) => cargarOfertaCursos(this.academico, params),
  });

  protected readonly esDocente = computed(() => this.auth.rolActivo()?.rol === 'DOCENTE');

  /** El curso de la URL, si el rol activo lo puede elegir. */
  protected readonly curso = computed<CursoConNombre | null>(() => {
    const id = this.cursoId();
    if (id === null || !this.oferta.hasValue()) return null;
    return this.oferta.value().cursos.find((c) => c.id === id) ?? null;
  });

  private readonly periodoManual = signal<number | null>(null);
  /** Manda el periodo del curso elegido; si no hay curso, el que se eligió a mano o el más reciente. */
  protected readonly periodoId = computed<number | null>(() => {
    const curso = this.curso();
    if (curso) return curso.periodoAcademicoId;
    if (!this.oferta.hasValue()) return null;
    const periodos = this.oferta.value().periodos;
    const manual = this.periodoManual();
    if (manual !== null && periodos.some((p) => p.id === manual)) return manual;
    return periodos[0]?.id ?? null;
  });

  protected readonly cursosDelPeriodo = computed(() => {
    if (!this.oferta.hasValue()) return [];
    const periodoId = this.periodoId();
    return this.oferta.value().cursos.filter((c) => c.periodoAcademicoId === periodoId);
  });

  protected readonly matriculas = rxResource({
    params: () => this.curso()?.id,
    stream: ({ params }) => this.academico.matriculas(params, 'ACTIVA'),
  });

  /** Filas que ya entraron en pantalla: solo esas piden su nombre. Se reinicia con cada curso. */
  protected readonly vistas = signal<ReadonlySet<number>>(new Set());

  constructor() {
    effect(() => {
      this.curso();
      untracked(() => this.vistas.set(new Set()));
    });

    effect(() => {
      const curso = this.curso();
      untracked(() => this.cursoElegido.emit(curso));
    });

    // Un curso que el rol no puede elegir, o un estudiante sin curso, se descartan.
    effect(() => {
      const cursoId = this.cursoId();
      const estudianteId = this.estudianteId();
      if (cursoId === null) {
        if (estudianteId !== null) untracked(() => this.corregir.emit({ cursoId: null, estudianteId: null }));
        return;
      }
      if (this.oferta.hasValue() && this.curso() === null) {
        untracked(() => this.corregir.emit({ cursoId: null, estudianteId: null }));
      }
    });

    // Un estudiante sin matrícula ACTIVA en el curso se descarta; el curso se conserva.
    effect(() => {
      const curso = this.curso();
      const estudianteId = this.estudianteId();
      if (curso === null || estudianteId === null || !this.matriculas.hasValue()) return;
      if (!this.matriculas.value().some((m) => m.estudianteId === estudianteId)) {
        untracked(() => this.corregir.emit({ cursoId: curso.id, estudianteId: null }));
      }
    });
  }

  protected alCambiarPeriodo(valor: string): void {
    const periodoId = Number(valor);
    this.periodoManual.set(periodoId);
    if (this.curso() && this.curso()!.periodoAcademicoId !== periodoId) this.cambiarCurso.emit(null);
  }

  protected alCambiarCurso(valor: string): void {
    this.cambiarCurso.emit(valor === '' ? null : Number(valor));
  }

  protected marcarVista(estudianteId: number): void {
    this.vistas.update((vistas) => new Set(vistas).add(estudianteId));
  }
}
