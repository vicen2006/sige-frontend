import { formatearFechaRelativa } from './fecha-relativa';

/** Fecha local → ISO, para que las pruebas no dependan de la zona horaria. */
function iso(anio: number, mes: number, dia: number, hora = 0, minuto = 0, segundo = 0): string {
  return new Date(anio, mes - 1, dia, hora, minuto, segundo).toISOString();
}

describe('formatearFechaRelativa', () => {
  const ahora = new Date(2026, 11, 17, 15, 0, 0); // 17 de diciembre de 2026, 15:00

  it('menos de 1 minuto: "hace un momento"', () => {
    expect(formatearFechaRelativa(iso(2026, 12, 17, 14, 59, 30), ahora)).toBe('hace un momento');
  });

  it('una fecha del futuro (reloj desfasado): "hace un momento"', () => {
    expect(formatearFechaRelativa(iso(2026, 12, 17, 15, 2), ahora)).toBe('hace un momento');
  });

  it('menos de 1 hora: "hace N minutos"', () => {
    expect(formatearFechaRelativa(iso(2026, 12, 17, 14, 35), ahora)).toBe('hace 25 minutos');
    expect(formatearFechaRelativa(iso(2026, 12, 17, 14, 59), ahora)).toBe('hace 1 minuto');
  });

  it('mismo día: "hace N horas"', () => {
    expect(formatearFechaRelativa(iso(2026, 12, 17, 13, 0), ahora)).toBe('hace 2 horas');
    expect(formatearFechaRelativa(iso(2026, 12, 17, 0, 5), ahora)).toBe('hace 14 horas');
  });

  it('día anterior: "ayer"', () => {
    expect(formatearFechaRelativa(iso(2026, 12, 16, 9, 0), ahora)).toBe('ayer');
  });

  it('cambio de día: a las 00:30, las 22:00 de la noche anterior es "ayer"', () => {
    const pasadaMedianoche = new Date(2026, 11, 17, 0, 30);
    expect(formatearFechaRelativa(iso(2026, 12, 16, 22, 0), pasadaMedianoche)).toBe('ayer');
  });

  it('cambio de día: a las 00:30, las 23:50 de la noche anterior sigue en minutos', () => {
    const pasadaMedianoche = new Date(2026, 11, 17, 0, 30);
    expect(formatearFechaRelativa(iso(2026, 12, 16, 23, 50), pasadaMedianoche)).toBe('hace 40 minutos');
  });

  it('menos de 7 días: "hace N días"', () => {
    expect(formatearFechaRelativa(iso(2026, 12, 15, 18, 0), ahora)).toBe('hace 2 días');
    expect(formatearFechaRelativa(iso(2026, 12, 11, 8, 0), ahora)).toBe('hace 6 días');
  });

  it('desde 7 días: fecha sin año si es el año actual', () => {
    expect(formatearFechaRelativa(iso(2026, 12, 10, 16, 0), ahora)).toBe('10 de diciembre');
    expect(formatearFechaRelativa(iso(2026, 12, 3, 9, 0), ahora)).toBe('3 de diciembre');
  });

  it('una fecha de otro año lleva el año', () => {
    expect(formatearFechaRelativa(iso(2025, 12, 3, 9, 0), ahora)).toBe('3 de diciembre de 2025');
  });

  it('en enero, una fecha de diciembre reciente sigue siendo relativa', () => {
    const enero = new Date(2027, 0, 2, 10, 0);
    expect(formatearFechaRelativa(iso(2026, 12, 31, 10, 0), enero)).toBe('hace 2 días');
  });
});
