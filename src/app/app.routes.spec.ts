import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { AuthService } from './core/auth/sesion/auth.service';

@Component({ template: '' })
class Vacio {}

function base64Url(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  const binario = Array.from(bytes, (b) => String.fromCharCode(b)).join('');
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function crearToken(roles = [{ personaRolId: 7, rol: 'DOCENTE' }]): string {
  const payload = {
    sub: '12',
    usuario: 'ana',
    exp: Math.floor(Date.now() / 1000) + 3600,
    roles,
  };
  return `${base64Url('{"alg":"HS256"}')}.${base64Url(JSON.stringify(payload))}.firma`;
}

describe('rutas de la aplicación', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        // `/sin-permiso` llega con la SPEC 06; aquí basta un destino vacío.
        provideRouter([...routes, { path: 'sin-permiso', component: Vacio }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
  });

  it('/ lleva a /login', async () => {
    await RouterTestingHarness.create('/');
    expect(TestBed.inject(Router).url).toBe('/login');
  });

  it('/login tiene el título de la pestaña', async () => {
    await RouterTestingHarness.create('/login');
    expect(document.title).toBe('Ingresar · SIGE Escolar');
  });

  it('con sesión y rol activo, /login lleva al inicio del rol', async () => {
    localStorage.setItem('sige:sesion:v1', crearToken());
    TestBed.inject(AuthService).restaurar();
    await RouterTestingHarness.create('/login');
    expect(TestBed.inject(Router).url).toBe('/docente');
  });

  it('/elegir-rol tiene el título de la pestaña', async () => {
    localStorage.setItem('sige:sesion:v1', crearToken([
      { personaRolId: 7, rol: 'DOCENTE' },
      { personaRolId: 9, rol: 'APODERADO' },
    ]));
    TestBed.inject(AuthService).restaurar();
    await RouterTestingHarness.create('/elegir-rol');
    expect(TestBed.inject(Router).url).toBe('/elegir-rol');
    expect(document.title).toBe('Elegir rol · SIGE Escolar');
  });

  it('sin sesión, /elegir-rol lleva a /login', async () => {
    await RouterTestingHarness.create('/elegir-rol');
    expect(TestBed.inject(Router).url).toBe('/login');
  });

  it('con rol activo, /elegir-rol lleva al inicio del rol', async () => {
    localStorage.setItem('sige:sesion:v1', crearToken());
    TestBed.inject(AuthService).restaurar();
    await RouterTestingHarness.create('/elegir-rol');
    expect(TestBed.inject(Router).url).toBe('/docente');
  });

  describe('portadas por rol', () => {
    const PORTADAS: [string, string, string][] = [
      ['DIRECTIVO', '/directivo', 'directivo'],
      ['ADMINISTRATIVO', '/administrativo', 'administrativo'],
      ['DOCENTE', '/docente', 'docente'],
      ['INSPECTOR', '/inspector', 'inspector'],
      ['APODERADO', '/apoderado', 'apoderado'],
      ['ESTUDIANTE', '/estudiante', 'estudiante'],
    ];

    afterEach(() => TestBed.inject(AuthService).cerrarSesion());

    for (const [rol, ruta, nombre] of PORTADAS) {
      it(`${rol} entra a ${ruta} dentro del marco`, async () => {
        localStorage.setItem('sige:sesion:v1', crearToken([{ personaRolId: 3, rol }]));
        TestBed.inject(AuthService).restaurar();
        const harness = await RouterTestingHarness.create(ruta);
        const el = harness.fixture.nativeElement as HTMLElement;

        expect(TestBed.inject(Router).url).toBe(ruta);
        expect(el.querySelector('app-shell main app-portada-rol')).not.toBeNull();
        expect(el.querySelector('h1')!.textContent).toBe('Hola, ana');
        expect(el.textContent).toContain(`Tu panel de ${nombre} se está preparando.`);
        expect(document.title).toBe('Inicio · SIGE Escolar');
      });
    }

    it('un rol distinto es redirigido a /sin-permiso', async () => {
      localStorage.setItem('sige:sesion:v1', crearToken());
      TestBed.inject(AuthService).restaurar();
      await RouterTestingHarness.create('/directivo');
      expect(TestBed.inject(Router).url).toBe('/sin-permiso');
    });

    it('sin sesión, una portada lleva a /login con retorno', async () => {
      await RouterTestingHarness.create('/docente');
      expect(TestBed.inject(Router).url).toBe('/login?retorno=%2Fdocente');
    });

    it('la carga inicial no mueve el foco a main', async () => {
      localStorage.setItem('sige:sesion:v1', crearToken());
      TestBed.inject(AuthService).restaurar();
      const harness = await RouterTestingHarness.create('/docente');
      TestBed.tick();
      expect(document.activeElement).not.toBe(harness.fixture.nativeElement.querySelector('main#contenido'));
    });

    it('el foco pasa a main al terminar la navegación', async () => {
      localStorage.setItem('sige:sesion:v1', crearToken());
      TestBed.inject(AuthService).restaurar();
      const harness = await RouterTestingHarness.create('/docente');
      const el = harness.fixture.nativeElement as HTMLElement;
      el.querySelector<HTMLAnchorElement>('a')!.focus();

      await harness.navigateByUrl('/docente?otra=1');
      TestBed.tick();
      expect(document.activeElement).toBe(el.querySelector('main#contenido'));
    });
  });
});
