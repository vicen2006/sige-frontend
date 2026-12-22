import { formatearNota, leerNota, MENSAJES_NOTA } from './nota';

describe('leerNota', () => {
  it('lee un entero, coma y punto', () => {
    expect(leerNota('5')).toEqual({ tipo: 'valida', valor: 5 });
    expect(leerNota('5,5')).toEqual({ tipo: 'valida', valor: 5.5 });
    expect(leerNota('5.5')).toEqual({ tipo: 'valida', valor: 5.5 });
  });

  it('recorta los espacios', () => {
    expect(leerNota(' 5,5 ')).toEqual({ tipo: 'valida', valor: 5.5 });
  });

  it('acepta los extremos 1,0 y 7,0', () => {
    expect(leerNota('1,0')).toEqual({ tipo: 'valida', valor: 1 });
    expect(leerNota('7')).toEqual({ tipo: 'valida', valor: 7 });
  });

  it('un texto vacío o solo espacios es vacía', () => {
    expect(leerNota('')).toEqual({ tipo: 'vacia' });
    expect(leerNota('   ')).toEqual({ tipo: 'vacia' });
  });

  it('"abc" se rechaza por formato', () => {
    expect(leerNota('abc')).toEqual({ tipo: 'invalida', motivo: 'formato', mensaje: MENSAJES_NOTA.formato });
    expect(leerNota('5,')).toMatchObject({ motivo: 'formato' });
    expect(leerNota('5,5,5')).toMatchObject({ motivo: 'formato' });
  });

  it('"5,55" se rechaza por tener más de un decimal', () => {
    expect(leerNota('5,55')).toEqual({ tipo: 'invalida', motivo: 'decimales', mensaje: MENSAJES_NOTA.decimales });
  });

  it('"0,9" y "7,1" se rechazan por estar fuera de rango', () => {
    expect(leerNota('0,9')).toEqual({ tipo: 'invalida', motivo: 'rango', mensaje: MENSAJES_NOTA.rango });
    expect(leerNota('7,1')).toMatchObject({ motivo: 'rango' });
    expect(leerNota('-2')).toMatchObject({ motivo: 'rango' });
  });

  it('los mensajes son los de la spec', () => {
    expect(MENSAJES_NOTA).toEqual({
      formato: 'Escribe un número, por ejemplo 5,5',
      decimales: 'Usa un decimal como máximo, por ejemplo 5,5',
      rango: 'La nota debe estar entre 1,0 y 7,0',
    });
  });
});

describe('formatearNota', () => {
  it('5 → "5,0" y 5.5 → "5,5"', () => {
    expect(formatearNota(5)).toBe('5,0');
    expect(formatearNota(5.5)).toBe('5,5');
  });
});
