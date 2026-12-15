import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthService } from '../../auth/auth.service';
import { RedireccionSesion } from '../../auth/redireccion-sesion';
import { Pantalla } from '../pantalla';
import { Shell } from './shell';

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

const UN_ROL = [{ personaRolId: 7, rol: 'DOCENTE' }];
const VARIOS_ROLES = [
  { personaRolId: 7, rol: 'DOCENTE' },
  { personaRolId: 9, rol: 'APODERADO' },
  { personaRolId: 11, rol: 'APODERADO' },
];

describe('Shell', () => {
  let auth: AuthService;
  const esEscritorio = signal(true);

  beforeEach(() => {
    localStorage.clear();
    esEscritorio.set(true);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'login', component: Vacio },
          {
            path: '',
            component: Shell,
            children: [
              { path: 'docente', component: Vacio },
              { path: 'apoderado', component: Vacio },
              { path: 'otra', component: Vacio },
            ],
          },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Pantalla, useValue: { esEscritorio: esEscritorio.asReadonly() } },
      ],
    });
    auth = TestBed.inject(AuthService);
    iniciar(UN_ROL);
  });

  afterEach(() => {
    auth.cerrarSesion();
    document.querySelectorAll('.cdk-overlay-container').forEach((c) => (c.innerHTML = ''));
  });

  /** Restaura una sesión con esos roles y deja activo el primero. */
  function iniciar(roles: { personaRolId: number; rol: string }[]): void {
    localStorage.clear();
    localStorage.setItem('sige:sesion:v1', crearToken(roles));
    auth.restaurar();
    auth.elegirRol(roles[0].personaRolId);
  }

  async function abrir(url = '/docente') {
    TestBed.inject(RedireccionSesion);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    const el = harness.fixture.nativeElement as HTMLElement;
    const terminar = async () => {
      TestBed.tick();
      await harness.fixture.whenStable();
    };
    /** Abre el menú de usuario y devuelve sus opciones (el CDK lo dibuja fuera del componente). */
    const abrirMenu = async () => {
      el.querySelector<HTMLButtonElement>('button.menu-usuario')!.click();
      await terminar();
      return Array.from(document.querySelectorAll<HTMLButtonElement>('[cdkmenuitem]'));
    };
    return { el, terminar, abrirMenu, router: TestBed.inject(Router) };
  }

  describe('menú de usuario', () => {
    it('muestra el usuario y el rol activo', async () => {
      const { el } = await abrir();
      const boton = el.querySelector('button.menu-usuario')!;
      expect(boton.querySelector('.usuario')!.textContent).toBe('ana');
      expect(boton.querySelector('.usuario')!.getAttribute('title')).toBe('ana');
      expect(boton.querySelector('.rol-activo')!.textContent).toBe('Docente');
    });

    it('con un solo rol no aparece "Cambiar de rol"', async () => {
      const { abrirMenu } = await abrir();
      const opciones = await abrirMenu();
      expect(document.body.textContent).not.toContain('Cambiar de rol');
      expect(opciones.map((o) => o.textContent!.trim())).toEqual(['Cerrar sesión']);
    });

    it('con varios roles ofrece los otros, uno por nombre', async () => {
      iniciar(VARIOS_ROLES);
      const { abrirMenu } = await abrir();
      const opciones = await abrirMenu();
      expect(document.body.textContent).toContain('Cambiar de rol');
      expect(opciones.map((o) => o.textContent!.trim())).toEqual(['Apoderado', 'Cerrar sesión']);
    });

    it('elegir otro rol lo deja activo y va a su inicio', async () => {
      iniciar(VARIOS_ROLES);
      const { abrirMenu, terminar, router } = await abrir();
      (await abrirMenu())[0].click();
      await terminar();
      expect(auth.personaRolActivo()).toBe(9);
      expect(router.url).toBe('/apoderado');
    });

    it('"Cerrar sesión" cierra la sesión sin motivo y va a /login', async () => {
      const { abrirMenu, terminar, router } = await abrir();
      const opciones = await abrirMenu();
      opciones.at(-1)!.click();
      await terminar();
      expect(auth.estaAutenticado()).toBe(false);
      expect(auth.motivoCierre()).toBeNull();
      expect(router.url).toBe('/login');
    });
  });

  it('la navegación muestra los ítems del rol activo', async () => {
    const { el } = await abrir();
    const enlaces = el.querySelectorAll<HTMLAnchorElement>('nav a');
    expect(enlaces).toHaveLength(1);
    expect(enlaces[0].textContent!.trim()).toBe('Inicio');
    expect(enlaces[0].getAttribute('href')).toBe('/docente');
  });

  it('la zona de contenido es un main con id="contenido"', async () => {
    const { el } = await abrir();
    const main = el.querySelector('main')!;
    expect(main.id).toBe('contenido');
    expect(main.getAttribute('tabindex')).toBe('-1');
  });

  it('"Saltar al contenido" es el primer enlace y lleva el foco a main', async () => {
    const { el } = await abrir();
    const saltar = el.querySelector<HTMLAnchorElement>('a')!;
    expect(saltar.textContent!.trim()).toBe('Saltar al contenido');
    saltar.click();
    expect(document.activeElement).toBe(el.querySelector('main'));
  });

  it('el ítem de la ruta actual lleva aria-current="page"', async () => {
    const { el } = await abrir();
    expect(el.querySelector('nav a')!.getAttribute('aria-current')).toBe('page');
  });

  it('fuera de la ruta del ítem no lleva aria-current', async () => {
    const { el } = await abrir('/otra');
    expect(el.querySelector('nav a')!.hasAttribute('aria-current')).toBe(false);
  });
});
