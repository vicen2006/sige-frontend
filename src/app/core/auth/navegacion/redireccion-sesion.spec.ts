import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { vi } from 'vitest';
import { AuthService } from '../sesion/auth.service';
import { RedireccionSesion } from './redireccion-sesion';

function base64Url(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  const binario = Array.from(bytes, (b) => String.fromCharCode(b)).join('');
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function crearToken(segundosDeVida = 3600): string {
  const payload = {
    sub: '12',
    usuario: 'ana',
    exp: Math.floor(Date.now() / 1000) + segundosDeVida,
    roles: [{ personaRolId: 7, rol: 'DOCENTE' }],
  };
  return `${base64Url('{"alg":"HS256"}')}.${base64Url(JSON.stringify(payload))}.firma`;
}

describe('RedireccionSesion', () => {
  let auth: AuthService;
  let router: Router;
  let navegar: ReturnType<typeof vi.spyOn>;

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
  });

  afterEach(() => {
    auth.cerrarSesion();
    vi.useRealTimers();
  });

  function iniciar(segundosDeVida?: number): void {
    localStorage.setItem('sige:sesion:v1', crearToken(segundosDeVida));
    auth.restaurar();
  }

  function urlNavegada(): string {
    expect(navegar).toHaveBeenCalledTimes(1);
    return router.serializeUrl(navegar.mock.calls[0][0] as UrlTree);
  }

  it('un cierre voluntario lleva a /login sin retorno', async () => {
    iniciar();
    TestBed.inject(RedireccionSesion);
    await router.navigateByUrl('/docente/algo');
    navegar.mockClear();

    auth.cerrarSesion();
    TestBed.tick();

    expect(urlNavegada()).toBe('/login');
  });

  it('un 401 desde /docente/algo lleva a /login con retorno', async () => {
    iniciar();
    TestBed.inject(RedireccionSesion);
    await router.navigateByUrl('/docente/algo');
    navegar.mockClear();

    auth.cerrarSesion('rechazada');
    TestBed.tick();

    expect(urlNavegada()).toBe('/login?retorno=%2Fdocente%2Falgo');
  });

  it('el vencimiento del token lleva a /login con retorno y motivo vencida', async () => {
    await router.navigateByUrl('/docente/algo');
    vi.useFakeTimers();
    iniciar(5);
    TestBed.inject(RedireccionSesion);
    TestBed.tick();
    navegar.mockClear();

    vi.advanceTimersByTime(6000);
    TestBed.tick();

    expect(auth.motivoCierre()).toBe('vencida');
    expect(urlNavegada()).toBe('/login?retorno=%2Fdocente%2Falgo');
  });

  it('ya en /login no vuelve a navegar', async () => {
    iniciar();
    TestBed.inject(RedireccionSesion);
    await router.navigateByUrl('/login');
    navegar.mockClear();

    auth.cerrarSesion('rechazada');
    TestBed.tick();

    expect(navegar).not.toHaveBeenCalled();
  });

  it('arrancar sin sesión no navega', () => {
    TestBed.inject(RedireccionSesion);
    TestBed.tick();
    expect(navegar).not.toHaveBeenCalled();
  });

  it('arrancar con sesión restaurada no navega', () => {
    iniciar();
    TestBed.inject(RedireccionSesion);
    TestBed.tick();
    expect(navegar).not.toHaveBeenCalled();
  });

  it('iniciar sesión no navega', () => {
    TestBed.inject(RedireccionSesion);
    TestBed.tick();
    iniciar();
    TestBed.tick();
    expect(navegar).not.toHaveBeenCalled();
  });
});
