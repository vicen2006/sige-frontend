import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ErrorSesion } from '../auth.models';
import { AuthService } from './auth.service';

function base64Url(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  const binario = Array.from(bytes, (b) => String.fromCharCode(b)).join('');
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function crearToken(roles: { personaRolId: number; rol: string }[], exp?: number): string {
  const payload = {
    sub: '12',
    usuario: 'ana',
    exp: exp ?? Math.floor(Date.now() / 1000) + 3600,
    roles,
  };
  return `${base64Url('{"alg":"HS256"}')}.${base64Url(JSON.stringify(payload))}.firma`;
}

const UN_ROL = [{ personaRolId: 7, rol: 'DOCENTE' }];
const DOS_ROLES = [
  { personaRolId: 7, rol: 'DOCENTE' },
  { personaRolId: 9, rol: 'APODERADO' },
];

function crearServicio(): AuthService {
  return TestBed.inject(AuthService);
}

describe('AuthService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
  });

  describe('restaurar', () => {
    it('sin nada guardado deja la sesión vacía', () => {
      const auth = crearServicio();
      auth.restaurar();
      expect(auth.estaAutenticado()).toBe(false);
      expect(auth.rolActivo()).toBeNull();
      expect(auth.personaRolActivo()).toBeNull();
      expect(auth.roles()).toEqual([]);
    });

    it('con un solo rol lo deja como rol activo', () => {
      localStorage.setItem('sige:sesion:v1', crearToken(UN_ROL));
      const auth = crearServicio();
      auth.restaurar();
      expect(auth.estaAutenticado()).toBe(true);
      expect(auth.rolActivo()).toEqual({ personaRolId: 7, rol: 'DOCENTE' });
      expect(auth.personaRolActivo()).toBe(7);
    });

    it('con varios roles deja el rol activo en null', () => {
      localStorage.setItem('sige:sesion:v1', crearToken(DOS_ROLES));
      const auth = crearServicio();
      auth.restaurar();
      expect(auth.estaAutenticado()).toBe(true);
      expect(auth.roles()).toHaveLength(2);
      expect(auth.rolActivo()).toBeNull();
      expect(auth.personaRolActivo()).toBeNull();
    });

    it('restaura el rol activo guardado si sigue en el token', () => {
      localStorage.setItem('sige:sesion:v1', crearToken(DOS_ROLES));
      localStorage.setItem('sige:rol-activo:v1', '9');
      const auth = crearServicio();
      auth.restaurar();
      expect(auth.personaRolActivo()).toBe(9);
    });

    it('descarta el rol guardado que ya no existe', () => {
      localStorage.setItem('sige:sesion:v1', crearToken(DOS_ROLES));
      localStorage.setItem('sige:rol-activo:v1', '99');
      const auth = crearServicio();
      auth.restaurar();
      expect(auth.estaAutenticado()).toBe(true);
      expect(auth.rolActivo()).toBeNull();
    });

    it('no restaura un token vencido y lo borra', () => {
      const vencido = Math.floor(Date.now() / 1000) - 10;
      localStorage.setItem('sige:sesion:v1', crearToken(UN_ROL, vencido));
      localStorage.setItem('sige:rol-activo:v1', '7');
      const auth = crearServicio();
      auth.restaurar();
      expect(auth.estaAutenticado()).toBe(false);
      expect(localStorage.getItem('sige:sesion:v1')).toBeNull();
      expect(localStorage.getItem('sige:rol-activo:v1')).toBeNull();
    });

    it('no restaura un token corrupto y no lanza error', () => {
      localStorage.setItem('sige:sesion:v1', 'basura');
      const auth = crearServicio();
      expect(() => auth.restaurar()).not.toThrow();
      expect(auth.estaAutenticado()).toBe(false);
      expect(localStorage.getItem('sige:sesion:v1')).toBeNull();
    });
  });

  describe('iniciarSesion', () => {
    function respuesta(token: string, roles: string[]) {
      return { token, tipo: 'Bearer', personaId: 12, usuario: 'ana', roles };
    }

    function iniciar(auth: AuthService, cuerpo: ReturnType<typeof respuesta> | { status: number }) {
      const http = TestBed.inject(HttpTestingController);
      let resultado: 'ok' | unknown = undefined;
      auth.iniciarSesion('ana', 'clave').subscribe({
        next: () => (resultado = 'ok'),
        error: (e: unknown) => (resultado = e),
      });
      const peticion = http.expectOne('/api/identidad/auth/login');
      expect(peticion.request.method).toBe('POST');
      expect(peticion.request.body).toEqual({ usuario: 'ana', password: 'clave' });
      if ('status' in cuerpo) {
        peticion.flush({ mensaje: 'Credenciales inválidas' }, { status: cuerpo.status, statusText: 'Error' });
      } else {
        peticion.flush(cuerpo);
      }
      return resultado;
    }

    it('con un solo rol deja la sesión y el rol activo', () => {
      const token = crearToken(UN_ROL);
      const auth = crearServicio();
      expect(iniciar(auth, respuesta(token, ['DOCENTE']))).toBe('ok');
      expect(auth.estaAutenticado()).toBe(true);
      expect(auth.sesion()?.usuario).toBe('ana');
      expect(auth.personaRolActivo()).toBe(7);
      expect(localStorage.getItem('sige:sesion:v1')).toBe(token);
      expect(localStorage.getItem('sige:rol-activo:v1')).toBe('7');
    });

    it('con varios roles deja el rol activo en null', () => {
      const auth = crearServicio();
      expect(iniciar(auth, respuesta(crearToken(DOS_ROLES), ['DOCENTE', 'APODERADO']))).toBe('ok');
      expect(auth.estaAutenticado()).toBe(true);
      expect(auth.roles()).toHaveLength(2);
      expect(auth.rolActivo()).toBeNull();
    });

    it('limpia el motivo de cierre anterior', () => {
      localStorage.setItem('sige:sesion:v1', crearToken(UN_ROL));
      const auth = crearServicio();
      auth.restaurar();
      auth.cerrarSesion('vencida');
      expect(auth.motivoCierre()).toBe('vencida');
      iniciar(auth, respuesta(crearToken(UN_ROL), ['DOCENTE']));
      expect(auth.motivoCierre()).toBeNull();
    });

    it('una cuenta sin roles falla con sin-roles y no deja sesión', () => {
      const auth = crearServicio();
      const error = iniciar(auth, respuesta(crearToken(UN_ROL), []));
      expect(error).toBeInstanceOf(ErrorSesion);
      expect((error as ErrorSesion).causa).toBe('sin-roles');
      expect(auth.estaAutenticado()).toBe(false);
      expect(localStorage.getItem('sige:sesion:v1')).toBeNull();
    });

    it('un token inválido falla con token-invalido y no deja sesión', () => {
      const auth = crearServicio();
      const error = iniciar(auth, respuesta('basura', ['DOCENTE']));
      expect(error).toBeInstanceOf(ErrorSesion);
      expect((error as ErrorSesion).causa).toBe('token-invalido');
      expect(auth.estaAutenticado()).toBe(false);
      expect(localStorage.getItem('sige:sesion:v1')).toBeNull();
    });

    it('un error HTTP se propaga sin tocar el estado', () => {
      localStorage.setItem('sige:sesion:v1', crearToken(UN_ROL));
      const auth = crearServicio();
      auth.restaurar();
      const error = iniciar(auth, { status: 401 });
      expect(error).toBeInstanceOf(HttpErrorResponse);
      expect((error as HttpErrorResponse).status).toBe(401);
      expect(auth.estaAutenticado()).toBe(true);
      expect(auth.personaRolActivo()).toBe(7);
    });
  });

  describe('elegirRol', () => {
    it('cambia el rol activo y lo guarda', () => {
      localStorage.setItem('sige:sesion:v1', crearToken(DOS_ROLES));
      const auth = crearServicio();
      auth.restaurar();
      auth.elegirRol(9);
      expect(auth.rolActivo()).toEqual({ personaRolId: 9, rol: 'APODERADO' });
      expect(localStorage.getItem('sige:rol-activo:v1')).toBe('9');
    });

    it('ignora un personaRolId que no está en el token', () => {
      localStorage.setItem('sige:sesion:v1', crearToken(DOS_ROLES));
      localStorage.setItem('sige:rol-activo:v1', '7');
      const auth = crearServicio();
      auth.restaurar();
      auth.elegirRol(99);
      expect(auth.personaRolActivo()).toBe(7);
      expect(localStorage.getItem('sige:rol-activo:v1')).toBe('7');
    });
  });

  describe('cierre automático por vencimiento', () => {
    const AHORA = new Date('2026-01-01T00:00:00Z');
    const SEGUNDO = 1000;
    const DIA = 86_400 * SEGUNDO;

    function restaurarConExp(segundosHastaVencer: number): AuthService {
      const exp = AHORA.getTime() / 1000 + segundosHastaVencer;
      localStorage.setItem('sige:sesion:v1', crearToken(UN_ROL, exp));
      const auth = crearServicio();
      auth.restaurar();
      return auth;
    }

    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(AHORA);
    });
    afterEach(() => vi.useRealTimers());

    it('cierra la sesión sola al vencer el token y deja el motivo en vencida', () => {
      const auth = restaurarConExp(60);
      vi.advanceTimersByTime(59 * SEGUNDO);
      expect(auth.estaAutenticado()).toBe(true);
      vi.advanceTimersByTime(1 * SEGUNDO);
      expect(auth.estaAutenticado()).toBe(false);
      expect(auth.motivoCierre()).toBe('vencida');
      expect(localStorage.getItem('sige:sesion:v1')).toBeNull();
    });

    it('cerrar la sesión cancela el temporizador', () => {
      const auth = restaurarConExp(60);
      expect(vi.getTimerCount()).toBe(1);
      auth.cerrarSesion();
      expect(vi.getTimerCount()).toBe(0);
    });

    it('con un plazo mayor al máximo de setTimeout reprograma por tramos', () => {
      const auth = restaurarConExp(30 * 86_400);
      vi.advanceTimersByTime(25 * DIA);
      expect(auth.estaAutenticado()).toBe(true);
      expect(vi.getTimerCount()).toBe(1);
      vi.advanceTimersByTime(5 * DIA);
      expect(auth.estaAutenticado()).toBe(false);
      expect(auth.motivoCierre()).toBe('vencida');
    });

    it('iniciar sesión programa el vencimiento', () => {
      const auth = crearServicio();
      const http = TestBed.inject(HttpTestingController);
      const exp = AHORA.getTime() / 1000 + 60;
      auth.iniciarSesion('ana', 'clave').subscribe();
      http.expectOne('/api/identidad/auth/login').flush({
        token: crearToken(UN_ROL, exp),
        tipo: 'Bearer',
        personaId: 12,
        usuario: 'ana',
        roles: ['DOCENTE'],
      });
      expect(auth.estaAutenticado()).toBe(true);
      vi.advanceTimersByTime(60 * SEGUNDO);
      expect(auth.estaAutenticado()).toBe(false);
      expect(auth.motivoCierre()).toBe('vencida');
    });
  });

  describe('cerrarSesion', () => {
    function conSesion(): AuthService {
      localStorage.setItem('sige:sesion:v1', crearToken(UN_ROL));
      const auth = crearServicio();
      auth.restaurar();
      return auth;
    }

    it('sin motivo borra todo y deja motivoCierre en null', () => {
      const auth = conSesion();
      auth.cerrarSesion();
      expect(auth.estaAutenticado()).toBe(false);
      expect(auth.rolActivo()).toBeNull();
      expect(auth.motivoCierre()).toBeNull();
      expect(localStorage.getItem('sige:sesion:v1')).toBeNull();
      expect(localStorage.getItem('sige:rol-activo:v1')).toBeNull();
    });

    it('con motivo lo guarda en motivoCierre', () => {
      const auth = conSesion();
      auth.cerrarSesion('rechazada');
      expect(auth.motivoCierre()).toBe('rechazada');
    });

    it('una segunda llamada no pisa el motivo', () => {
      const auth = conSesion();
      auth.cerrarSesion('vencida');
      auth.cerrarSesion('rechazada');
      auth.cerrarSesion();
      expect(auth.motivoCierre()).toBe('vencida');
    });
  });
});
