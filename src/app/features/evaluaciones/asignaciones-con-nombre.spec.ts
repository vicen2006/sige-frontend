import { AsignacionDocente, Asignatura, CursoConNombre } from '../../core/academico/academico.models';
import { asignacionesConNombre } from './asignaciones-con-nombre';

const ASIGNATURAS: Asignatura[] = [
  { id: 1, nombre: 'Matemática' },
  { id: 2, nombre: 'Historia' },
  { id: 3, nombre: 'Lenguaje' },
];

/** Cursos de años abiertos, ya con nombre (salida de `cursosPorRol`). */
const CURSOS: CursoConNombre[] = [
  { id: 10, nombre: '1° Medio A', periodoAcademicoId: 5 },
  { id: 11, nombre: '10° Especial A', periodoAcademicoId: 5 },
  { id: 12, nombre: '2° Medio B', periodoAcademicoId: 6 },
];

function asignacion(
  id: number,
  asignaturaId: number,
  cursoId: number,
  estado: AsignacionDocente['estado'] = 'VIGENTE',
): AsignacionDocente {
  return {
    id,
    docentePersonaRolId: 7,
    asignaturaId,
    cursoId,
    fechaInicioVigencia: '2026-03-01',
    fechaTerminoVigencia: estado === 'VIGENTE' ? null : '2026-06-30',
    estado,
  };
}

describe('asignacionesConNombre', () => {
  it('arma el nombre "Asignatura · Curso" y conserva curso y año', () => {
    const [primera] = asignacionesConNombre([asignacion(40, 1, 10)], CURSOS, ASIGNATURAS);
    expect(primera).toEqual({ id: 40, nombre: 'Matemática · 1° Medio A', cursoId: 10, periodoAcademicoId: 5 });
  });

  it('sin asignatura conocida muestra solo el curso', () => {
    const [primera] = asignacionesConNombre([asignacion(40, 99, 10)], CURSOS, ASIGNATURAS);
    expect(primera.nombre).toBe('1° Medio A');
  });

  it('deja fuera las asignaciones NO_VIGENTE', () => {
    const resultado = asignacionesConNombre(
      [asignacion(40, 1, 10), asignacion(41, 2, 10, 'NO_VIGENTE')],
      CURSOS,
      ASIGNATURAS,
    );
    expect(resultado.map((a) => a.id)).toEqual([40]);
  });

  it('deja fuera las asignaciones cuyo curso no es de un año abierto', () => {
    const resultado = asignacionesConNombre([asignacion(40, 1, 10), asignacion(42, 1, 77)], CURSOS, ASIGNATURAS);
    expect(resultado.map((a) => a.id)).toEqual([40]);
  });

  it('ordena por curso (numérico) y luego por asignatura', () => {
    const resultado = asignacionesConNombre(
      [
        asignacion(40, 1, 11),
        asignacion(41, 1, 12),
        asignacion(42, 1, 10),
        asignacion(43, 3, 10),
        asignacion(44, 2, 10),
      ],
      CURSOS,
      ASIGNATURAS,
    );
    expect(resultado.map((a) => a.nombre)).toEqual([
      'Historia · 1° Medio A',
      'Lenguaje · 1° Medio A',
      'Matemática · 1° Medio A',
      'Matemática · 2° Medio B',
      'Matemática · 10° Especial A',
    ]);
  });

  it('sin asignaciones devuelve una lista vacía', () => {
    expect(asignacionesConNombre([], CURSOS, ASIGNATURAS)).toEqual([]);
  });
});
