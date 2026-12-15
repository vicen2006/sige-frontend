import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, computed, Provider, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';
import { RolSesion } from '../../../core/auth/auth.models';
import { AuthService } from '../../../core/auth/sesion/auth.service';
import { RedireccionSesion } from '../../../core/auth/navegacion/redireccion-sesion';
import { ElegirRol } from './elegir-rol';

@Component({ template: '' })
class Vacio {}

function base64Url(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  const binario = Array.from(bytes, (b) => String.fromCharCode(b)).join('');
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function crearToken(roles: { personaRolId: number; rol: string }[]): string {
  const payload = { sub: '12', usuario: 'ana', exp: Math.floor(Date.now() / 1000) + 3600, roles };
  return `${base64Url('{"alg":"HS256"}')}.${base64Url(JSON.stringify(payload))}.firma`;
}

const DOS_ROLES = [
  { personaRolId: 7, rol: 'DOCENTE' },
  { personaRolId: 9, rol: 'APODERADO' },
];

function configurar(proveedores: Provider[] = []): void {
  localStorage.clear();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'elegir-rol', component: ElegirRol },
        { path: 'login', component: Vacio },
        { path: 'docente', component: Vacio },
        { path: 'docente/notas', component: Vacio },
        { path: 'apoderado', component: Vacio },
      ]),
      provideHttpClient(),
      provideHttpClientTesting(),
      ...proveedores,
    ],
  });
}

async function abrir(url = '/elegir-rol') {
  TestBed.inject(RedireccionSesion);
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl(url);
  const el = harness.routeNativeElement as HTMLElement;
  const opcion = (titulo: string) =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('app-selector-rol button')).find((b) =>
      b.textContent!.includes(titulo),
    )!;
  const terminar = async () => {
    TestBed.tick();
    await harness.fixture.whenStable();
  };
  return { el, opcion, terminar, router: TestBed.inject(Router) };
}

describe('ElegirRol', () => {
  describe('con sesión de dos roles', () => {
    let auth: AuthService;

    beforeEach(() => {
      configurar();
      auth = TestBed.inject(AuthService);
      localStorage.setItem('sige:sesion:v1', crearToken(DOS_ROLES));
      auth.restaurar();
    });

    afterEach(() => auth.cerrarSesion());

    it('muestra el título, el saludo con el usuario y una opción por rol', async () => {
      const { el } = await abrir();
      expect(el.querySelector('h1')!.textContent).toContain('¿Con qué rol quieres entrar?');
      expect(el.textContent).toContain('Hola, ana');
      expect(el.querySelectorAll('app-selector-rol button')).toHaveLength(2);
    });

    it('elegir un rol lo deja activo y va al inicio del rol', async () => {
      const { opcion, terminar, router } = await abrir();
      opcion('Apoderado').click();
      await terminar();
      expect(auth.personaRolActivo()).toBe(9);
      expect(router.url).toBe('/apoderado');
    });

    it('elegir un rol con retorno seguro va al retorno', async () => {
      const { opcion, terminar, router } = await abrir('/elegir-rol?retorno=%2Fdocente%2Fnotas');
      opcion('Docente').click();
      await terminar();
      expect(auth.personaRolActivo()).toBe(7);
      expect(router.url).toBe('/docente/notas');
    });

    it('ignora un retorno externo y va al inicio del rol', async () => {
      const { opcion, terminar, router } = await abrir('/elegir-rol?retorno=https://otro.sitio');
      opcion('Docente').click();
      await terminar();
      expect(router.url).toBe('/docente');
    });

    it('"Ingresar con otra cuenta" cierra la sesión sin motivo y va a /login', async () => {
      const { el, terminar, router } = await abrir('/elegir-rol?retorno=%2Fdocente%2Fnotas');
      el.querySelector<HTMLButtonElement>('button.salir')!.click();
      await terminar();
      expect(auth.estaAutenticado()).toBe(false);
      expect(auth.motivoCierre()).toBeNull();
      expect(router.url).toBe('/login');
    });
  });

  describe('con sesión sin roles', () => {
    // `decodificarJwt` no acepta tokens sin roles, así que se simula el servicio.
    const autenticado = signal(true);
    const servicio = {
      estaAutenticado: autenticado.asReadonly(),
      sesion: computed(() => (autenticado() ? { usuario: 'ana' } : null)),
      roles: signal<RolSesion[]>([]).asReadonly(),
      rolActivo: signal<RolSesion | null>(null).asReadonly(),
      motivoCierre: signal(null).asReadonly(),
      elegirRol: vi.fn(),
      cerrarSesion: vi.fn(() => autenticado.set(false)),
    };

    beforeEach(() => {
      autenticado.set(true);
      servicio.cerrarSesion.mockClear();
      configurar([{ provide: AuthService, useValue: servicio }]);
    });

    it('cierra la sesión y va a /login', async () => {
      const { terminar, router } = await abrir();
      await terminar();
      expect(servicio.cerrarSesion).toHaveBeenCalledWith();
      expect(router.url).toBe('/login');
    });
  });
});
