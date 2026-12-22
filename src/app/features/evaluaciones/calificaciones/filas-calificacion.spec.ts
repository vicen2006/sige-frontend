import { Calificacion } from '../../../core/notas/notas.models';
import { armarFilas } from './filas-calificacion';

function nota(id: number, estudianteId: number, resultado: number): Calificacion {
  return { id, evaluacionId: 21, estudianteId, resultado };
}

describe('armarFilas', () => {
  it('sigue el orden de las matrículas, con su nota o vacías', () => {
    const { filas } = armarFilas(
      [{ estudianteId: 30 }, { estudianteId: 10 }, { estudianteId: 20 }],
      [nota(1, 10, 5), nota(2, 30, 3.5)],
    );

    expect(filas.map((f) => f.estudianteId)).toEqual([30, 10, 20]);
    expect(filas[0]).toEqual({
      estudianteId: 30,
      calificacionId: 2,
      guardada: 3.5,
      texto: '3,5',
      estado: 'sin-cambios',
      error: null,
    });
    expect(filas[1]).toMatchObject({ calificacionId: 1, guardada: 5, texto: '5,0' });
    expect(filas[2]).toMatchObject({ calificacionId: null, guardada: null, texto: '' });
  });

  it('las notas de estudiantes sin matrícula activa quedan aparte', () => {
    const { filas, sinMatricula } = armarFilas([{ estudianteId: 10 }], [nota(1, 10, 6), nota(2, 99, 4.2)]);

    expect(filas.map((f) => f.estudianteId)).toEqual([10]);
    expect(sinMatricula).toEqual([{ estudianteId: 99, resultado: 4.2 }]);
  });

  it('un estudiante repetido en las matrículas aparece una sola vez', () => {
    const { filas } = armarFilas([{ estudianteId: 10 }, { estudianteId: 10 }], []);
    expect(filas).toHaveLength(1);
  });

  it('sin matrículas ni notas todo queda vacío', () => {
    expect(armarFilas([], [])).toEqual({ filas: [], sinMatricula: [] });
  });
});
