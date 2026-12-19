import { AsignacionDocente, Curso, NivelEducativo } from '../../core/academico/academico.models';
import { cursosPorRol } from './cursos-por-rol';

const NIVELES: NivelEducativo[] = [
  { id: 1, nombre: '2° Medio' },
  { id: 2, nombre: '1° Medio' },
  { id: 3, nombre: '10° Especial' },
];

function curso(id: number, nivelEducativoId: number, paralelo: string): Curso {
  return { id, nivelEducativoId, periodoAcademicoId: 5, paralelo, profesorJefePersonaRolId: 99 };
}

function asignacion(
  id: number,
  cursoId: number,
  estado: AsignacionDocente['estado'] = 'VIGENTE',
): AsignacionDocente {
  return {
    id,
    docentePersonaRolId: 7,
    asignaturaId: id,
    cursoId,
    fechaInicioVigencia: '2026-03-01',
    fechaTerminoVigencia: estado === 'VIGENTE' ? null : '2026-06-30',
    estado,
  };
}

const CURSOS: Curso[] = [curso(10, 1, 'B'), curso(11, 2, 'A'), curso(12, 1, 'A'), curso(13, 3, 'A')];

describe('cursosPorRol', () => {
  it('INSPECTOR ve todos los cursos del periodo', () => {
    const resultado = cursosPorRol('INSPECTOR', CURSOS, NIVELES, []);
    expect(resultado.map((c) => c.id).sort()).toEqual([10, 11, 12, 13]);
  });

  it('arma el nombre como "nivel paralelo" y conserva el periodo', () => {
    const [primero] = cursosPorRol('INSPECTOR', [curso(11, 2, 'A')], NIVELES, []);
    expect(primero).toEqual({ id: 11, nombre: '1° Medio A', periodoAcademicoId: 5 });
  });

  it('ordena por nombre de nivel (numérico) y luego por paralelo', () => {
    const nombres = cursosPorRol('INSPECTOR', CURSOS, NIVELES, []).map((c) => c.nombre);
    expect(nombres).toEqual(['1° Medio A', '2° Medio A', '2° Medio B', '10° Especial A']);
  });

  it('DOCENTE ve solo los cursos con asignación VIGENTE', () => {
    const asignaciones = [asignacion(1, 10), asignacion(2, 11, 'NO_VIGENTE')];
    const resultado = cursosPorRol('DOCENTE', CURSOS, NIVELES, asignaciones);
    expect(resultado.map((c) => c.id)).toEqual([10]);
  });

  it('DOCENTE con varias asignaturas en un curso lo ve una sola vez', () => {
    const asignaciones = [asignacion(1, 12), asignacion(2, 12), asignacion(3, 12)];
    const resultado = cursosPorRol('DOCENTE', CURSOS, NIVELES, asignaciones);
    expect(resultado.map((c) => c.id)).toEqual([12]);
  });

  it('DOCENTE no ve cursos asignados de otro periodo (no están en la lista del periodo)', () => {
    const asignaciones = [asignacion(1, 10), asignacion(2, 999)];
    const resultado = cursosPorRol('DOCENTE', CURSOS, NIVELES, asignaciones);
    expect(resultado.map((c) => c.id)).toEqual([10]);
  });

  it('DOCENTE sin asignaciones vigentes no ve cursos', () => {
    expect(cursosPorRol('DOCENTE', CURSOS, NIVELES, [asignacion(1, 10, 'NO_VIGENTE')])).toEqual([]);
  });

  it('otros roles no ven cursos', () => {
    expect(cursosPorRol('DIRECTIVO', CURSOS, NIVELES, [])).toEqual([]);
    expect(cursosPorRol('APODERADO', CURSOS, NIVELES, [asignacion(1, 10)])).toEqual([]);
  });

  it('sin nivel conocido usa solo el paralelo', () => {
    const [primero] = cursosPorRol('INSPECTOR', [curso(20, 404, 'C')], NIVELES, []);
    expect(primero.nombre).toBe('C');
  });
});
