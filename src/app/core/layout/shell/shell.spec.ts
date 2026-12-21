import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../../auth/sesion/auth.service';
import { crearNombrePersona, NombrePersona } from '../../personas/personas.models';
import { PersonasService } from '../../personas/personas.service';
import { RedireccionSesion } from '../../auth/navegacion/redireccion-sesion';
import { MENU_POR_ROL } from '../menu-por-rol';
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
  /** Por defecto el nombre falla y la cabecera muestra el `usuario`, como antes de resolver nombres. */
  let respuestaPersona: Observable<NombrePersona>;
  const personas = { porPersonaId: vi.fn(() => respuestaPersona) };

  beforeEach(() => {
    localStorage.clear();
    esEscritorio.set(true);
    respuestaPersona = throwError(() => new HttpErrorResponse({ status: 500 }));
    personas.porPersonaId.mockClear();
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
        { provide: PersonasService, useValue: personas },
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

  it('la cabecera tiene la campana antes del menú de usuario', async () => {
    const { el } = await abrir();
    const cabecera = el.querySelector('header.cabecera')!;
    const campana = cabecera.querySelector('app-campana')!;
    expect(campana).not.toBeNull();
    expect(campana.nextElementSibling!.classList).toContain('menu-usuario');
  });

  describe('navegación según rol y ancho', () => {
    const barraInferior = (el: HTMLElement) => el.querySelector('nav.barra-inferior');
    const botonCajon = (el: HTMLElement) => el.querySelector<HTMLButtonElement>('button.abrir-cajon');

    for (const rol of ['DIRECTIVO', 'ADMINISTRATIVO', 'DOCENTE', 'INSPECTOR', 'APODERADO', 'ESTUDIANTE']) {
      it(`en escritorio ${rol} ve la barra lateral`, async () => {
        iniciar([{ personaRolId: 9, rol }]);
        const { el } = await abrir('/otra');
        expect(el.querySelector('nav.barra-lateral a')!.textContent!.trim()).toBe('Inicio');
        expect(barraInferior(el)).toBeNull();
        expect(botonCajon(el)).toBeNull();
      });
    }

    for (const rol of ['APODERADO', 'ESTUDIANTE']) {
      it(`en móvil ${rol} ve la barra inferior`, async () => {
        esEscritorio.set(false);
        iniciar([{ personaRolId: 9, rol }]);
        const { el } = await abrir('/otra');
        expect(barraInferior(el)!.querySelectorAll('a')).toHaveLength(1);
        expect(el.querySelector('nav.barra-lateral')).toBeNull();
        expect(botonCajon(el)).toBeNull();
        expect(el.querySelector('button.boton-mas')).toBeNull();
      });
    }

    for (const rol of ['DIRECTIVO', 'ADMINISTRATIVO', 'DOCENTE', 'INSPECTOR']) {
      it(`en móvil ${rol} ve el botón que abre el cajón`, async () => {
        esEscritorio.set(false);
        iniciar([{ personaRolId: 9, rol }]);
        const { el, terminar } = await abrir('/otra');
        expect(barraInferior(el)).toBeNull();
        expect(el.querySelector('nav.barra-lateral')).toBeNull();
        expect(el.querySelector('.cajon')).toBeNull();

        botonCajon(el)!.click();
        await terminar();
        expect(el.querySelector('.cajon nav a')!.textContent!.trim()).toBe('Inicio');
        expect(botonCajon(el)!.getAttribute('aria-expanded')).toBe('true');
      });
    }

    it('el cajón se cierra con Escape y devuelve el foco a su botón', async () => {
      esEscritorio.set(false);
      const { el, terminar } = await abrir();
      const boton = botonCajon(el)!;
      boton.focus();
      boton.click();
      await terminar();

      // Que el foco entre al cajón no se puede comprobar aquí: jsdom no tiene diseño y el CDK
      // considera invisibles todos los elementos. Se verifica a mano en el navegador.
      const cajon = el.querySelector<HTMLElement>('.cajon')!;
      cajon.querySelector<HTMLAnchorElement>('nav a')!.focus();
      cajon.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await terminar();
      expect(el.querySelector('.cajon')).toBeNull();
      expect(document.activeElement).toBe(boton);
    });

    it('elegir un destino en el cajón lo cierra', async () => {
      esEscritorio.set(false);
      const { el, terminar } = await abrir('/otra');
      botonCajon(el)!.click();
      await terminar();
      el.querySelector<HTMLAnchorElement>('.cajon nav a')!.click();
      await terminar();
      expect(el.querySelector('.cajon')).toBeNull();
    });

    describe('con más de 5 ítems', () => {
      const original = MENU_POR_ROL.APODERADO;

      beforeEach(() => {
        MENU_POR_ROL.APODERADO = Array.from({ length: 7 }, (_, i) => ({
          etiqueta: `Ítem ${i}`,
          ruta: i === 0 ? '/apoderado' : `/otra?i=${i}`,
          icono: 'house',
        }));
        esEscritorio.set(false);
        iniciar([{ personaRolId: 9, rol: 'APODERADO' }]);
      });

      afterEach(() => (MENU_POR_ROL.APODERADO = original));

      it('la barra inferior muestra 4 y el botón "Más" con el resto', async () => {
        const { el, terminar } = await abrir('/apoderado');
        const barra = barraInferior(el)!;
        expect(barra.querySelectorAll(':scope > ul > li > a')).toHaveLength(4);
        const mas = barra.querySelector<HTMLButtonElement>('button.boton-mas')!;
        expect(mas.getAttribute('aria-expanded')).toBe('false');

        mas.click();
        await terminar();
        const panel = el.querySelector('#panel-mas')!;
        expect(Array.from(panel.querySelectorAll('a'), (a) => a.textContent!.trim())).toEqual([
          'Ítem 4',
          'Ítem 5',
          'Ítem 6',
        ]);
        expect(mas.getAttribute('aria-expanded')).toBe('true');
      });

      it('el panel "Más" se cierra con Escape y devuelve el foco a su botón', async () => {
        const { el, terminar } = await abrir('/apoderado');
        const mas = el.querySelector<HTMLButtonElement>('button.boton-mas')!;
        mas.click();
        await terminar();

        const enlace = el.querySelector<HTMLAnchorElement>('#panel-mas a')!;
        enlace.focus();
        enlace.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await terminar();
        expect(el.querySelector('#panel-mas')).toBeNull();
        expect(document.activeElement).toBe(mas);
      });
    });

    it('al pasar a escritorio el cajón abierto desaparece', async () => {
      esEscritorio.set(false);
      const { el, terminar } = await abrir();
      botonCajon(el)!.click();
      await terminar();
      esEscritorio.set(true);
      await terminar();
      expect(el.querySelector('.cajon')).toBeNull();
      expect(el.querySelector('nav.barra-lateral')).not.toBeNull();
    });
  });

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

  describe('nombre de la persona de la sesión', () => {
    it('con el nombre resuelto muestra avatar y nombre completo, también en el menú', async () => {
      respuestaPersona = of(crearNombrePersona({ id: 12, nombres: 'María José', apellidos: 'de la Fuente Rojas' }));
      const { el, abrirMenu } = await abrir();
      expect(personas.porPersonaId).toHaveBeenCalledWith(12);

      const boton = el.querySelector('button.menu-usuario')!;
      expect(boton.querySelector('.usuario')!.textContent).toBe('María José de la Fuente Rojas');
      expect(boton.querySelector('.usuario')!.getAttribute('title')).toBe('María José de la Fuente Rojas');
      expect(boton.querySelector('app-avatar')!.textContent!.trim()).toBe('MF');
      expect(boton.querySelector('.icono-usuario')).toBeNull();

      await abrirMenu();
      expect(document.querySelector('.encabezado-menu .usuario')!.textContent).toBe('María José de la Fuente Rojas');
    });

    it('si falla muestra el usuario', async () => {
      const { el } = await abrir();
      const boton = el.querySelector('button.menu-usuario')!;
      expect(boton.querySelector('.usuario')!.textContent).toBe('ana');
      expect(boton.querySelector('app-avatar')).toBeNull();
      expect(boton.querySelector('.icono-usuario')).not.toBeNull();
    });
  });

  it('la navegación muestra los ítems del rol activo', async () => {
    const { el } = await abrir();
    const enlaces = el.querySelectorAll<HTMLAnchorElement>('nav a');
    expect(enlaces).toHaveLength(3);
    expect(enlaces[0].textContent!.trim()).toBe('Inicio');
    expect(enlaces[0].getAttribute('href')).toBe('/docente');
    expect(enlaces[1].textContent!.trim()).toBe('Anotaciones');
    expect(enlaces[1].getAttribute('href')).toBe('/anotaciones/estudiantes');
    expect(enlaces[2].textContent!.trim()).toBe('Evaluaciones');
    expect(enlaces[2].getAttribute('href')).toBe('/evaluaciones');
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
