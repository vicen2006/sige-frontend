import { decodificarJwt } from './jwt';

function base64Url(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  const binario = Array.from(bytes, (b) => String.fromCharCode(b)).join('');
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function crearToken(payload: object): string {
  return `${base64Url('{"alg":"HS256"}')}.${base64Url(JSON.stringify(payload))}.firma`;
}

const payloadValido = {
  sub: '12',
  usuario: 'ana',
  exp: 2_000_000_000,
  roles: [{ personaRolId: 7, rol: 'DOCENTE' }],
};

describe('decodificarJwt', () => {
  it('lee un token válido', () => {
    const token = crearToken(payloadValido);
    expect(decodificarJwt(token)).toEqual({
      token,
      personaId: 12,
      usuario: 'ana',
      expiraEn: 2_000_000_000_000,
      roles: [{ personaRolId: 7, rol: 'DOCENTE' }],
    });
  });

  it('devuelve null con un token malformado', () => {
    expect(decodificarJwt('esto-no-es-un-jwt')).toBeNull();
    expect(decodificarJwt('a.%%%.c')).toBeNull();
    expect(decodificarJwt(`a.${base64Url('no es json')}.c`)).toBeNull();
    expect(decodificarJwt('')).toBeNull();
  });

  it('devuelve null sin roles', () => {
    expect(decodificarJwt(crearToken({ ...payloadValido, roles: undefined }))).toBeNull();
    expect(decodificarJwt(crearToken({ ...payloadValido, roles: [] }))).toBeNull();
  });

  it('devuelve null sin exp', () => {
    expect(decodificarJwt(crearToken({ ...payloadValido, exp: undefined }))).toBeNull();
  });

  it('devuelve null sin sub', () => {
    expect(decodificarJwt(crearToken({ ...payloadValido, sub: undefined }))).toBeNull();
  });

  it('descarta los roles desconocidos y conserva los conocidos', () => {
    const sesion = decodificarJwt(
      crearToken({
        ...payloadValido,
        roles: [
          { personaRolId: 1, rol: 'EXTRATERRESTRE' },
          { personaRolId: 2, rol: 'INSPECTOR' },
        ],
      }),
    );
    expect(sesion?.roles).toEqual([{ personaRolId: 2, rol: 'INSPECTOR' }]);
  });

  it('devuelve null si ningún rol es conocido', () => {
    const token = crearToken({ ...payloadValido, roles: [{ personaRolId: 1, rol: 'OTRO' }] });
    expect(decodificarJwt(token)).toBeNull();
  });

  it('conserva los roles repetidos', () => {
    const sesion = decodificarJwt(
      crearToken({
        ...payloadValido,
        roles: [
          { personaRolId: 1, rol: 'DOCENTE' },
          { personaRolId: 2, rol: 'DOCENTE' },
        ],
      }),
    );
    expect(sesion?.roles).toHaveLength(2);
  });

  it('lee un usuario con tilde y eñe', () => {
    const sesion = decodificarJwt(crearToken({ ...payloadValido, usuario: 'José Ñandú' }));
    expect(sesion?.usuario).toBe('José Ñandú');
  });

  it('lee los caracteres - y _ del base64url', () => {
    const usuario = '?>?>?>?>?>?>?>?>';
    const token = crearToken({ ...payloadValido, usuario });
    expect(token.split('.')[1]).toMatch(/[-_]/);
    expect(decodificarJwt(token)?.usuario).toBe(usuario);
  });
});
