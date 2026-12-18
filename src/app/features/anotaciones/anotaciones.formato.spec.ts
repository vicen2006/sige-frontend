import {
  esGravedadAlta,
  ETIQUETA_CATEGORIA,
  ETIQUETA_ESTADO,
  ETIQUETA_GRAVEDAD,
  formatearFechaHora,
} from './anotaciones.formato';

describe('anotaciones.formato', () => {
  it('etiquetas de categoría, gravedad y estado', () => {
    expect(Object.values(ETIQUETA_CATEGORIA)).toEqual(['Positiva', 'Negativa', 'Académica']);
    expect(Object.values(ETIQUETA_GRAVEDAD)).toEqual(['Leve', 'Grave', 'Gravísima']);
    expect(Object.values(ETIQUETA_ESTADO)).toEqual(['Vigente', 'Anulada']);
  });

  it('GRAVE y GRAVISIMA son gravedad alta; LEVE y sin gravedad no', () => {
    expect(esGravedadAlta('GRAVE')).toBe(true);
    expect(esGravedadAlta('GRAVISIMA')).toBe(true);
    expect(esGravedadAlta('LEVE')).toBe(false);
    expect(esGravedadAlta(null)).toBe(false);
  });

  it('formatea la fecha como dd-mm-aaaa HH:mm, sin mover la hora', () => {
    expect(formatearFechaHora('2026-12-17T10:30:00')).toBe('17-12-2026 10:30');
    expect(formatearFechaHora('2026-03-05T08:05:00')).toBe('05-03-2026 08:05');
  });

  it('usa 24 horas: medianoche es 00 y la tarde no lleva a. m./p. m.', () => {
    expect(formatearFechaHora('2026-01-02T00:15:00')).toBe('02-01-2026 00:15');
    expect(formatearFechaHora('2026-01-02T23:59:00')).toBe('02-01-2026 23:59');
  });
});
