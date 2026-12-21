import { convertToParamMap } from '@angular/router';
import { aQueryParams, leerSeleccion } from './seleccion-url';

describe('leerSeleccion', () => {
  it('lee asignación y subperiodo', () => {
    expect(leerSeleccion(convertToParamMap({ asignacion: '40', subperiodo: '9' }))).toEqual({
      asignacionId: 40,
      subperiodoId: 9,
      corregir: false,
    });
  });

  it('sin parámetros no corrige', () => {
    expect(leerSeleccion(convertToParamMap({}))).toEqual({
      asignacionId: null,
      subperiodoId: null,
      corregir: false,
    });
  });

  it('solo con asignación no corrige', () => {
    expect(leerSeleccion(convertToParamMap({ asignacion: '40' }))).toEqual({
      asignacionId: 40,
      subperiodoId: null,
      corregir: false,
    });
  });

  it.each([
    [{ asignacion: 'abc' }, { asignacionId: null, subperiodoId: null }],
    [{ asignacion: '0', subperiodo: '9' }, { asignacionId: null, subperiodoId: 9 }],
    [{ asignacion: '40', subperiodo: '-3' }, { asignacionId: 40, subperiodoId: null }],
    [{ asignacion: '40', subperiodo: '2.5' }, { asignacionId: 40, subperiodoId: null }],
    [{ asignacion: '040', subperiodo: '9' }, { asignacionId: 40, subperiodoId: 9 }],
    [{ asignacion: '99999999999999999999' }, { asignacionId: null, subperiodoId: null }],
  ])('%o se marca para corregir', (params, esperado) => {
    expect(leerSeleccion(convertToParamMap(params))).toEqual({ ...esperado, corregir: true });
  });
});

describe('aQueryParams', () => {
  it('omite lo nulo', () => {
    expect(aQueryParams(40, 9)).toEqual({ asignacion: '40', subperiodo: '9' });
    expect(aQueryParams(40, null)).toEqual({ asignacion: '40' });
    expect(aQueryParams(null, 9)).toEqual({ subperiodo: '9' });
    expect(aQueryParams(null, null)).toEqual({});
  });
});
