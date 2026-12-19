import { convertToParamMap } from '@angular/router';
import { aQueryParams, leerEleccion } from './eleccion-url';

describe('leerEleccion', () => {
  it('lee curso, estudiante y anotación', () => {
    expect(leerEleccion(convertToParamMap({ curso: '10', estudiante: '30', anotacion: '7' }))).toEqual({
      cursoId: 10,
      estudianteId: 30,
      anotacionId: 7,
      corregir: false,
    });
  });

  it('sin parámetros no corrige', () => {
    expect(leerEleccion(convertToParamMap({}))).toEqual({
      cursoId: null,
      estudianteId: null,
      anotacionId: null,
      corregir: false,
    });
  });

  it.each([
    [{ curso: 'abc' }, { cursoId: null, estudianteId: null, anotacionId: null }],
    [{ curso: '0' }, { cursoId: null, estudianteId: null, anotacionId: null }],
    [{ curso: '10', estudiante: '-3' }, { cursoId: 10, estudianteId: null, anotacionId: null }],
    [{ estudiante: '30' }, { cursoId: null, estudianteId: null, anotacionId: null }],
    [{ curso: '10', anotacion: '7' }, { cursoId: 10, estudianteId: null, anotacionId: null }],
    [{ curso: '010', estudiante: '30' }, { cursoId: 10, estudianteId: 30, anotacionId: null }],
  ])('%o se corrige', (params, esperado) => {
    expect(leerEleccion(convertToParamMap(params))).toEqual({ ...esperado, corregir: true });
  });
});

describe('aQueryParams', () => {
  it('omite lo nulo y lo que depende de lo nulo', () => {
    expect(aQueryParams(10, 30, 7)).toEqual({ curso: '10', estudiante: '30', anotacion: '7' });
    expect(aQueryParams(10, 30)).toEqual({ curso: '10', estudiante: '30' });
    expect(aQueryParams(10, null, 7)).toEqual({ curso: '10' });
    expect(aQueryParams(null, 30)).toEqual({});
  });
});
