import { SubperiodoAcademico } from '../../core/academico/academico.models';
import { ordenarSubperiodos, subperiodoPorDefecto } from './subperiodo-por-defecto';

function subperiodo(
  id: number,
  fechaInicio: string,
  fechaTermino: string,
  estado: SubperiodoAcademico['estado'] = 'ABIERTO',
): SubperiodoAcademico {
  return { id, periodoAcademicoId: 5, nombre: `Subperiodo ${id}`, fechaInicio, fechaTermino, estado };
}

const PRIMERO = subperiodo(1, '2026-03-03', '2026-07-10');
const SEGUNDO = subperiodo(2, '2026-07-27', '2026-12-18');

describe('ordenarSubperiodos', () => {
  it('ordena por fechaInicio sin modificar la lista original', () => {
    const original = [SEGUNDO, PRIMERO];
    expect(ordenarSubperiodos(original).map((s) => s.id)).toEqual([1, 2]);
    expect(original.map((s) => s.id)).toEqual([2, 1]);
  });
});

describe('subperiodoPorDefecto', () => {
  it('elige el que contiene la fecha de hoy', () => {
    expect(subperiodoPorDefecto([PRIMERO, SEGUNDO], '2026-09-01')?.id).toBe(2);
  });

  it('los bordes del rango cuentan como dentro', () => {
    expect(subperiodoPorDefecto([SEGUNDO, PRIMERO], '2026-03-03')?.id).toBe(1);
    expect(subperiodoPorDefecto([SEGUNDO, PRIMERO], '2026-07-10')?.id).toBe(1);
  });

  it('el de hoy gana aunque esté CERRADO', () => {
    const cerrado = { ...PRIMERO, estado: 'CERRADO' as const };
    expect(subperiodoPorDefecto([cerrado, SEGUNDO], '2026-05-01')?.id).toBe(1);
  });

  it('si hoy no cae en ninguno (vacaciones), elige el primero ABIERTO', () => {
    const cerrado = { ...PRIMERO, estado: 'CERRADO' as const };
    expect(subperiodoPorDefecto([SEGUNDO, cerrado], '2026-07-20')?.id).toBe(2);
    expect(subperiodoPorDefecto([SEGUNDO, PRIMERO], '2026-07-20')?.id).toBe(1);
  });

  it('si todos están cerrados y hoy no cae en ninguno, elige el último', () => {
    const cerrados = [PRIMERO, SEGUNDO].map((s) => ({ ...s, estado: 'CERRADO' as const }));
    expect(subperiodoPorDefecto(cerrados, '2026-12-21')?.id).toBe(2);
  });

  it('sin subperiodos devuelve null', () => {
    expect(subperiodoPorDefecto([], '2026-05-01')).toBeNull();
  });
});
