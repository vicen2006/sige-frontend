import { AsignacionDocente, Curso, CursoConNombre, NivelEducativo } from '../../core/academico/academico.models';
import { Rol } from '../../core/auth/auth.models';

/** "1° Medio" antes que "2° Medio" y "2°" antes que "10°". */
const ORDEN = new Intl.Collator('es-CL', { numeric: true, sensitivity: 'base' });

/**
 * Cursos que el rol puede elegir, con nombre para mostrar ("1° Medio A") y ordenados por nivel y paralelo.
 * - INSPECTOR: todos los cursos del periodo.
 * - DOCENTE: solo los del periodo con una asignación VIGENTE, sin repetir (varias asignaturas en un curso).
 * - Otros roles: ninguno.
 * `cursos` son los del periodo ya elegido: lo que no está ahí no se ofrece.
 */
export function cursosPorRol(
  rol: Rol,
  cursos: readonly Curso[],
  niveles: readonly NivelEducativo[],
  asignaciones: readonly AsignacionDocente[],
): CursoConNombre[] {
  let visibles: readonly Curso[];
  if (rol === 'INSPECTOR') {
    visibles = cursos;
  } else if (rol === 'DOCENTE') {
    const asignados = new Set(asignaciones.filter((a) => a.estado === 'VIGENTE').map((a) => a.cursoId));
    visibles = cursos.filter((c) => asignados.has(c.id));
  } else {
    return [];
  }

  const nombreNivel = new Map(niveles.map((n) => [n.id, n.nombre]));
  const unicos = new Map(visibles.map((c) => [c.id, c]));

  return [...unicos.values()]
    .map((curso) => ({ curso, nivel: nombreNivel.get(curso.nivelEducativoId) ?? '' }))
    .sort((a, b) => ORDEN.compare(a.nivel, b.nivel) || ORDEN.compare(a.curso.paralelo, b.curso.paralelo))
    .map(({ curso, nivel }) => ({
      id: curso.id,
      // Sin nivel conocido queda solo el paralelo; no se inventa un nombre.
      nombre: nivel ? `${nivel} ${curso.paralelo}` : curso.paralelo,
      periodoAcademicoId: curso.periodoAcademicoId,
    }));
}
