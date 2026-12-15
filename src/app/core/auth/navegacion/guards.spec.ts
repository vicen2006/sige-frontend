import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { AuthService } from '../sesion/auth.service';
import { elegirRolGuard, invitadoGuard, rolGuard, sesionGuard } from './guards';

function base64Url(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  const binario = Array.from(bytes, (b) => String.fromCharCode(b)).join('');
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function crearToken(roles: { personaRolId: number; rol: string }[]): string {
  const payload = {
    sub: '12',
    usuario: 'ana',
    exp: Math.floor(Date.now() / 1000) + 3600,
    roles,
  };
  return `${base64Url('{"alg":"HS256"}')}.${base64Url(JSON.stringify(payload))}.firma`;
}

const UN_ROL = [{ personaRolId: 7, rol: 'DOCENTE' }];
const DOS_ROLES = [
  { personaRolId: 7, rol: 'DOCENTE' },
  { personaRolId: 9, rol: 'APODERADO' },
];

describe('guards', () => {
  let auth: AuthService;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  afterEach(() => auth.cerrarSesion());

  function iniciar(roles: { personaRolId: number; rol: string }[]): void {
    localStorage.setItem('sige:sesion:v1', crearToken(roles));
    auth.restaurar();
  }

  function ejecutar(guard: CanActivateFn, url = '/docente/notas'): boolean | UrlTree {
    return TestBed.runInInjectionContext(
      () => guard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot) as boolean | UrlTree,
    );
  }

  describe('sesionGuard', () => {
    it('sin sesión redirige a /login con retorno', () => {
      const resultado = ejecutar(sesionGuard);
      expect(router.serializeUrl(resultado as UrlTree)).toBe('/login?retorno=%2Fdocente%2Fnotas');
    });

    it('no copia un retorno inseguro', () => {
      const resultado = ejecutar(sesionGuard, '//otro.sitio');
      expect(router.serializeUrl(resultado as UrlTree)).toBe('/login');
    });

    it('con sesión sin rol activo redirige a /elegir-rol con retorno', () => {
      iniciar(DOS_ROLES);
      const resultado = ejecutar(sesionGuard);
      expect(router.serializeUrl(resultado as UrlTree)).toBe('/elegir-rol?retorno=%2Fdocente%2Fnotas');
    });

    it('con sesión y rol activo deja pasar', () => {
      iniciar(UN_ROL);
      expect(ejecutar(sesionGuard)).toBe(true);
    });
  });

  describe('rolGuard', () => {
    it('deja pasar con el rol indicado', () => {
      iniciar(UN_ROL);
      expect(ejecutar(rolGuard('DOCENTE'))).toBe(true);
    });

    it('acepta varios roles', () => {
      iniciar(UN_ROL);
      expect(ejecutar(rolGuard('DIRECTIVO', 'DOCENTE'))).toBe(true);
    });

    it('redirige a /sin-permiso con otro rol', () => {
      iniciar(UN_ROL);
      const resultado = ejecutar(rolGuard('DIRECTIVO'));
      expect(router.serializeUrl(resultado as UrlTree)).toBe('/sin-permiso');
    });

    it('redirige a /sin-permiso sin rol activo', () => {
      iniciar(DOS_ROLES);
      const resultado = ejecutar(rolGuard('DOCENTE'));
      expect(router.serializeUrl(resultado as UrlTree)).toBe('/sin-permiso');
    });
  });

  describe('invitadoGuard', () => {
    it('sin sesión deja pasar', () => {
      expect(ejecutar(invitadoGuard, '/login')).toBe(true);
    });

    it('con rol activo redirige al inicio del rol', () => {
      iniciar(UN_ROL);
      const resultado = ejecutar(invitadoGuard, '/login');
      expect(router.serializeUrl(resultado as UrlTree)).toBe('/docente');
    });

    it('con sesión sin rol activo redirige a /elegir-rol', () => {
      iniciar(DOS_ROLES);
      const resultado = ejecutar(invitadoGuard, '/login');
      expect(router.serializeUrl(resultado as UrlTree)).toBe('/elegir-rol');
    });
  });

  describe('elegirRolGuard', () => {
    it('sin sesión redirige a /login', () => {
      const resultado = ejecutar(elegirRolGuard, '/elegir-rol');
      expect(router.serializeUrl(resultado as UrlTree)).toBe('/login');
    });

    it('con sesión y rol activo redirige al inicio del rol', () => {
      iniciar(UN_ROL);
      const resultado = ejecutar(elegirRolGuard, '/elegir-rol');
      expect(router.serializeUrl(resultado as UrlTree)).toBe('/docente');
    });

    it('con sesión sin rol activo deja pasar', () => {
      iniciar(DOS_ROLES);
      expect(ejecutar(elegirRolGuard, '/elegir-rol')).toBe(true);
    });
  });
});
