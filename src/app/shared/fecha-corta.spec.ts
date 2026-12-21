import { formatearFecha, hoyIso } from './fecha-corta';

describe('formatearFecha', () => {
  it('2026-03-03 → 03-03-2026', () => {
    expect(formatearFecha('2026-03-03')).toBe('03-03-2026');
  });

  it('no corre el día: el 1 de enero sigue siendo el 1 de enero', () => {
    expect(formatearFecha('2027-01-01')).toBe('01-01-2027');
  });

  it('un texto con otro formato se devuelve tal cual', () => {
    expect(formatearFecha('2026-3-3')).toBe('2026-3-3');
    expect(formatearFecha('')).toBe('');
  });
});

describe('hoyIso', () => {
  it('usa la fecha local con ceros a la izquierda', () => {
    expect(hoyIso(new Date(2026, 2, 3, 12, 0))).toBe('2026-03-03');
  });

  it('a las 23:30 locales sigue siendo hoy, aunque en UTC ya sea mañana', () => {
    expect(hoyIso(new Date(2026, 11, 31, 23, 30))).toBe('2026-12-31');
  });

  it('a las 00:15 locales ya es hoy, aunque en UTC aún sea ayer', () => {
    expect(hoyIso(new Date(2027, 0, 1, 0, 15))).toBe('2027-01-01');
  });

  it('sin argumento usa el día de hoy', () => {
    const ahora = new Date();
    const esperado = hoyIso(new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), 12));
    expect(hoyIso()).toBe(esperado);
  });
});
