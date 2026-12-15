import { Rol } from '../auth.models';
import { INICIO_POR_ROL, rutaRetornoSegura } from './rutas';

describe('rutaRetornoSegura', () => {
  it('acepta una ruta interna', () => {
    expect(rutaRetornoSegura('/docente/cursos')).toBe('/docente/cursos');
  });

  it('acepta una ruta con parámetros y fragmento', () => {
    expect(rutaRetornoSegura('/docente/notas?curso=3&p=1#tabla')).toBe('/docente/notas?curso=3&p=1#tabla');
  });

  it('rechaza direcciones externas y esquemas', () => {
    expect(rutaRetornoSegura('//otro.sitio')).toBeNull();
    expect(rutaRetornoSegura('/\\otro.sitio')).toBeNull();
    expect(rutaRetornoSegura('https://otro.sitio')).toBeNull();
    expect(rutaRetornoSegura('javascript:alert(1)')).toBeNull();
  });

  it('rechaza texto sin barra inicial', () => {
    expect(rutaRetornoSegura('docente')).toBeNull();
  });

  it('rechaza caracteres de control', () => {
    expect(rutaRetornoSegura('/docente\n/x')).toBeNull();
    expect(rutaRetornoSegura('/docente\t')).toBeNull();
  });

  it('rechaza vacío, null, undefined y la raíz', () => {
    expect(rutaRetornoSegura('')).toBeNull();
    expect(rutaRetornoSegura(null)).toBeNull();
    expect(rutaRetornoSegura(undefined)).toBeNull();
    expect(rutaRetornoSegura('/')).toBeNull();
  });

  it('rechaza /login y /elegir-rol, con o sin parámetros', () => {
    expect(rutaRetornoSegura('/login')).toBeNull();
    expect(rutaRetornoSegura('/login?retorno=/x')).toBeNull();
    expect(rutaRetornoSegura('/login#a')).toBeNull();
    expect(rutaRetornoSegura('/elegir-rol')).toBeNull();
  });

  it('acepta rutas que solo empiezan igual que /login', () => {
    expect(rutaRetornoSegura('/login-ayuda')).toBe('/login-ayuda');
  });
});

describe('INICIO_POR_ROL', () => {
  it('tiene entrada para los seis roles', () => {
    const roles: Rol[] = ['ESTUDIANTE', 'APODERADO', 'DOCENTE', 'INSPECTOR', 'ADMINISTRATIVO', 'DIRECTIVO'];
    for (const rol of roles) {
      expect(INICIO_POR_ROL[rol]).toMatch(/^\/[a-z]+$/);
    }
    expect(Object.keys(INICIO_POR_ROL)).toHaveLength(6);
  });
});
