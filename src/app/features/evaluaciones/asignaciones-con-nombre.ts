import {
  AsignacionConNombre,
  AsignacionDocente,
  Asignatura,
  CursoConNombre,
} from '../../core/academico/academico.models';

/** Mismo criterio que `cursosPorRol`: "1° Medio" antes que "2° Medio" y "2°" antes que "10°". */
const ORDEN = new Intl.Collator('es-CL', { numeric: true, sensitivity: 'base' });

/**
 * Asignaciones que el docente puede elegir, con nombre "Matemática · 1° Medio A".
 * - Solo VIGENTE y cuyo curso está en `cursos` (los de años abiertos, ya con nombre).
 * - Orden por nombre de curso y luego por asignatura.
 * Sin nombre de asignatura conocido queda solo el curso; no se inventa un nombre.
 */
export function asignacionesConNombre(
  asignaciones: readonly AsignacionDocente[],
  cursos: readonly CursoConNombre[],
  asignaturas: readonly Asignatura[],
): AsignacionConNombre[] {
  const cursoPorId = new Map(cursos.map((c) => [c.id, c]));
  const nombreAsignatura = new Map(asignaturas.map((a) => [a.id, a.nombre]));

  return asignaciones
    .filter((a) => a.estado === 'VIGENTE')
    .flatMap((a) => {
      const curso = cursoPorId.get(a.cursoId);
      return curso ? [{ asignacion: a, curso, asignatura: nombreAsignatura.get(a.asignaturaId) ?? '' }] : [];
    })
    .sort(
      (a, b) =>
        ORDEN.compare(a.curso.nombre, b.curso.nombre) ||
        ORDEN.compare(a.asignatura, b.asignatura) ||
        a.asignacion.id - b.asignacion.id,
    )
    .map(({ asignacion, curso, asignatura }) => ({
      id: asignacion.id,
      nombre: asignatura ? `${asignatura} · ${curso.nombre}` : curso.nombre,
      cursoId: curso.id,
      periodoAcademicoId: curso.periodoAcademicoId,
    }));
}
