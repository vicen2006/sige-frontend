import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { AuthService } from '../sesion/auth.service';
import { inyectarCambiarRol } from './cambiar-rol';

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

const DOS_ROLES = [
  { personaRolId: 7, rol: 'DOCENTE' },
  { personaRolId: 9, rol: 'APODERADO' },
];

describe('inyectarCambiarRol', () => {
  let auth: AuthService;
  let router: Router;
  let navegar: ReturnType<typeof vi.spyOn>;
  let cambiarRol: (personaRolId: number) => void;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
    navegar = vi.spyOn(router, 'navigateByUrl');
    cambiarRol = TestBed.runInInjectionContext(() => inyectarCambiarRol());

    localStorage.setItem('sige:sesion:v1', crearToken(DOS_ROLES));
    auth.restaurar();
    auth.elegirRol(7);
  });

  afterEach(() => auth.cerrarSesion());

  it('cambia el rol activo y navega al inicio del rol nuevo', () => {
    cambiarRol(9);

    expect(auth.personaRolActivo()).toBe(9);
    expect(navegar).toHaveBeenCalledTimes(1);
    expect(navegar).toHaveBeenCalledWith('/apoderado');
  });

  it('elegir el rol ya activo no navega', () => {
    cambiarRol(7);

    expect(auth.personaRolActivo()).toBe(7);
    expect(navegar).not.toHaveBeenCalled();
  });

  it('un personaRolId que no está en la sesión no cambia nada y no navega', () => {
    cambiarRol(99);

    expect(auth.personaRolActivo()).toBe(7);
    expect(navegar).not.toHaveBeenCalled();
  });
});
