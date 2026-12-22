import { MENSAJES_NOTA } from '../../../shared/nota';
import { armarCambios, filaCambiada, MENSAJE_NOTA_BORRADA, validarFila } from './cambios-calificacion';

describe('filaCambiada', () => {
  it('"5" y "5,0" frente a 5.0 no son cambio', () => {
    expect(filaCambiada({ texto: '5', guardada: 5 })).toBe(false);
    expect(filaCambiada({ texto: '5,0', guardada: 5 })).toBe(false);
    expect(filaCambiada({ texto: ' 5.0 ', guardada: 5 })).toBe(false);
  });

  it('otra nota sí es cambio', () => {
    expect(filaCambiada({ texto: '5,5', guardada: 5 })).toBe(true);
  });

  it('vacío sin nota guardada no es cambio; con nota guardada sí', () => {
    expect(filaCambiada({ texto: '', guardada: null })).toBe(false);
    expect(filaCambiada({ texto: '', guardada: 5 })).toBe(true);
  });

  it('una nota escrita sin nota guardada es cambio, aunque sea inválida', () => {
    expect(filaCambiada({ texto: '6', guardada: null })).toBe(true);
    expect(filaCambiada({ texto: 'abc', guardada: null })).toBe(true);
  });
});

describe('validarFila', () => {
  it('vaciar una nota guardada es error', () => {
    expect(validarFila({ texto: '  ', guardada: 5 })).toBe(MENSAJE_NOTA_BORRADA);
  });

  it('vacío sin nota guardada es válido', () => {
    expect(validarFila({ texto: '', guardada: null })).toBeNull();
  });

  it('una nota mal escrita devuelve su mensaje', () => {
    expect(validarFila({ texto: '7,1', guardada: null })).toBe(MENSAJES_NOTA.rango);
    expect(validarFila({ texto: '5,55', guardada: 5 })).toBe(MENSAJES_NOTA.decimales);
  });

  it('una nota válida no tiene error', () => {
    expect(validarFila({ texto: '5.5', guardada: 4 })).toBeNull();
  });
});

describe('armarCambios', () => {
  it('POST para filas sin calificacionId y PATCH para las que lo tienen, solo las cambiadas', () => {
    const cambios = armarCambios(21, [
      { estudianteId: 10, calificacionId: null, guardada: null, texto: '5,5' },
      { estudianteId: 11, calificacionId: 40, guardada: 4, texto: '6' },
      { estudianteId: 12, calificacionId: 41, guardada: 5, texto: '5,0' },
      { estudianteId: 13, calificacionId: null, guardada: null, texto: '' },
    ]);

    expect(cambios).toEqual({
      tipo: 'operaciones',
      operaciones: [
        { tipo: 'crear', estudianteId: 10, datos: { evaluacionId: 21, estudianteId: 10, resultado: 5.5 } },
        { tipo: 'modificar', estudianteId: 11, calificacionId: 40, resultado: 6 },
      ],
    });
  });

  it('sin cambios no hay operaciones', () => {
    expect(
      armarCambios(21, [{ estudianteId: 10, calificacionId: 40, guardada: 5, texto: '5' }]),
    ).toEqual({ tipo: 'operaciones', operaciones: [] });
  });

  it('con alguna fila inválida no arma ninguna operación y devuelve los errores en orden', () => {
    const cambios = armarCambios(21, [
      { estudianteId: 10, calificacionId: null, guardada: null, texto: '5,5' },
      { estudianteId: 11, calificacionId: 40, guardada: 4, texto: '' },
      { estudianteId: 12, calificacionId: null, guardada: null, texto: '0,9' },
    ]);

    expect(cambios).toEqual({
      tipo: 'invalidas',
      errores: [
        { estudianteId: 11, mensaje: MENSAJE_NOTA_BORRADA },
        { estudianteId: 12, mensaje: MENSAJES_NOTA.rango },
      ],
    });
  });
});
