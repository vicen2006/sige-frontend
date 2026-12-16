import { avatar, AVATAR_COLORES, AVATAR_TEXTO, colorAvatar, iniciales } from './avatar';

describe('iniciales', () => {
  it('"María José" + "de la Fuente" da "MF"', () => {
    expect(iniciales({ nombres: 'María José', apellidos: 'de la Fuente' })).toBe('MF');
  });

  it('"María José de la Fuente Rojas" da "MF"', () => {
    expect(iniciales({ nombres: 'María José', apellidos: 'de la Fuente Rojas' })).toBe('MF');
  });

  it('omite las partículas sin importar mayúsculas', () => {
    expect(iniciales({ nombres: 'Juan', apellidos: 'Von Brandt' })).toBe('JB');
    expect(iniciales({ nombres: 'Ana', apellidos: 'Del Río' })).toBe('AR');
  });

  it('pasa la inicial a mayúscula', () => {
    expect(iniciales({ nombres: 'ñandú', apellidos: 'ávila' })).toBe('ÑÁ');
  });

  it('con nombres y apellidos vacíos da "?"', () => {
    expect(iniciales({ nombres: '', apellidos: '' })).toBe('?');
    expect(iniciales({ nombres: '   ', apellidos: ' ' })).toBe('?');
  });

  it('con solo un dato usa esa inicial', () => {
    expect(iniciales({ nombres: 'Pedro', apellidos: '' })).toBe('P');
  });
});

describe('colorAvatar', () => {
  it('el mismo personaId da siempre el mismo color', () => {
    expect(colorAvatar(12)).toBe(colorAvatar(12));
    expect(colorAvatar(12)).toBe(colorAvatar('12'));
  });

  it('siempre devuelve un color de la paleta', () => {
    for (let id = 1; id <= 50; id++) expect(AVATAR_COLORES).toContain(colorAvatar(id));
  });

  it('reparte ids distintos en más de un color', () => {
    const colores = new Set(Array.from({ length: 20 }, (_, i) => colorAvatar(i + 1)));
    expect(colores.size).toBeGreaterThan(1);
  });
});

describe('avatar', () => {
  it('junta iniciales, fondo y color de texto', () => {
    expect(avatar({ personaId: 12, nombres: 'María José', apellidos: 'de la Fuente Rojas' })).toEqual({
      texto: 'MF',
      fondo: colorAvatar(12),
      color: AVATAR_TEXTO,
    });
  });
});
