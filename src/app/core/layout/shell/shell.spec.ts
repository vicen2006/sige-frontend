import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthService } from '../../auth/auth.service';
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

describe('Shell', () => {
  let auth: AuthService;
  const esEscritorio = signal(true);

  beforeEach(() => {
    localStorage.clear();
    esEscritorio.set(true);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: '',
            component: Shell,
            children: [
              { path: 'docente', component: Vacio },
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
    localStorage.setItem('sige:sesion:v1', crearToken([{ personaRolId: 7, rol: 'DOCENTE' }]));
    auth.restaurar();
  });

  afterEach(() => auth.cerrarSesion());

  async function abrir(url = '/docente') {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    return harness.fixture.nativeElement as HTMLElement;
  }

  it('la navegación muestra los ítems del rol activo', async () => {
    const el = await abrir();
    const enlaces = el.querySelectorAll<HTMLAnchorElement>('nav a');
    expect(enlaces).toHaveLength(1);
    expect(enlaces[0].textContent!.trim()).toBe('Inicio');
    expect(enlaces[0].getAttribute('href')).toBe('/docente');
  });

  it('la zona de contenido es un main con id="contenido"', async () => {
    const el = await abrir();
    const main = el.querySelector('main')!;
    expect(main.id).toBe('contenido');
    expect(main.getAttribute('tabindex')).toBe('-1');
  });

  it('"Saltar al contenido" es el primer enlace y lleva el foco a main', async () => {
    const el = await abrir();
    const saltar = el.querySelector<HTMLAnchorElement>('a')!;
    expect(saltar.textContent!.trim()).toBe('Saltar al contenido');
    saltar.click();
    expect(document.activeElement).toBe(el.querySelector('main'));
  });

  it('el ítem de la ruta actual lleva aria-current="page"', async () => {
    const el = await abrir();
    expect(el.querySelector('nav a')!.getAttribute('aria-current')).toBe('page');
  });

  it('fuera de la ruta del ítem no lleva aria-current', async () => {
    const el = await abrir('/otra');
    expect(el.querySelector('nav a')!.hasAttribute('aria-current')).toBe(false);
  });
});
