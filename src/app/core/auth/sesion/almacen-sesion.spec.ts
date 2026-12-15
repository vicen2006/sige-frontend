import { vi } from 'vitest';
import {
  borrarSesion,
  guardarRolActivo,
  guardarToken,
  leerRolActivo,
  leerToken,
} from './almacen-sesion';

describe('almacen-sesion', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('guarda y lee el token con la clave versionada', () => {
    guardarToken('abc');
    expect(leerToken()).toBe('abc');
    expect(localStorage.getItem('sige:sesion:v1')).toBe('abc');
  });

  it('devuelve null si no hay token', () => {
    expect(leerToken()).toBeNull();
  });

  it('guarda y lee el rol activo con la clave versionada', () => {
    guardarRolActivo(7);
    expect(leerRolActivo()).toBe(7);
    expect(localStorage.getItem('sige:rol-activo:v1')).toBe('7');
  });

  it('devuelve null si no hay rol activo o el valor no es un entero', () => {
    expect(leerRolActivo()).toBeNull();
    localStorage.setItem('sige:rol-activo:v1', 'abc');
    expect(leerRolActivo()).toBeNull();
    localStorage.setItem('sige:rol-activo:v1', '');
    expect(leerRolActivo()).toBeNull();
    localStorage.setItem('sige:rol-activo:v1', '1.5');
    expect(leerRolActivo()).toBeNull();
  });

  it('borrarSesion elimina las dos claves', () => {
    guardarToken('abc');
    guardarRolActivo(7);
    borrarSesion();
    expect(localStorage.getItem('sige:sesion:v1')).toBeNull();
    expect(localStorage.getItem('sige:rol-activo:v1')).toBeNull();
  });

  describe('con localStorage que lanza error', () => {
    beforeEach(() => {
      const fallo = () => {
        throw new Error('almacenamiento bloqueado');
      };
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(fallo);
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(fallo);
      vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(fallo);
    });

    it('las lecturas devuelven null', () => {
      expect(leerToken()).toBeNull();
      expect(leerRolActivo()).toBeNull();
    });

    it('las escrituras y el borrado no lanzan', () => {
      expect(() => guardarToken('abc')).not.toThrow();
      expect(() => guardarRolActivo(7)).not.toThrow();
      expect(() => borrarSesion()).not.toThrow();
    });
  });
});
