import { Matricula } from '../../../core/academico/academico.models';
import { Calificacion } from '../../../core/notas/notas.models';
import { formatearNota } from '../../../shared/nota';

export type EstadoFila = 'sin-cambios' | 'cambiada' | 'guardando' | 'guardada' | 'error';

export interface FilaCalificacion {
  estudianteId: number;
  calificacionId: number | null; // null si aún no tiene nota
  guardada: number | null; // nota del servidor
  texto: string; // lo escrito en el campo
  estado: EstadoFila;
  error: string | null; // mensaje bajo el campo
}

// Estudiantes con nota en la evaluación pero sin matrícula ACTIVA en el curso: solo lectura.
export interface NotaSinMatricula {
  estudianteId: number;
  resultado: number;
}

export interface FilasCalificacion {
  filas: FilaCalificacion[];
  sinMatricula: NotaSinMatricula[];
}

/**
 * Une las matrículas ACTIVA del curso con las notas de la evaluación.
 * Las filas siguen el orden de las matrículas, sin reordenar; un estudiante repetido aparece una vez.
 * Las notas de estudiantes que no están en las matrículas quedan aparte, en el orden del backend.
 */
export function armarFilas(
  matriculas: readonly Pick<Matricula, 'estudianteId'>[],
  calificaciones: readonly Calificacion[],
): FilasCalificacion {
  const porEstudiante = new Map(calificaciones.map((c) => [c.estudianteId, c]));
  const vistos = new Set<number>();
  const filas: FilaCalificacion[] = [];

  for (const { estudianteId } of matriculas) {
    if (vistos.has(estudianteId)) continue;
    vistos.add(estudianteId);
    const calificacion = porEstudiante.get(estudianteId);
    filas.push({
      estudianteId,
      calificacionId: calificacion?.id ?? null,
      guardada: calificacion?.resultado ?? null,
      texto: calificacion ? formatearNota(calificacion.resultado) : '',
      estado: 'sin-cambios',
      error: null,
    });
  }

  const sinMatricula = calificaciones
    .filter((c) => !vistos.has(c.estudianteId))
    .map((c) => ({ estudianteId: c.estudianteId, resultado: c.resultado }));

  return { filas, sinMatricula };
}
