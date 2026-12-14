import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { AuthService } from './core/auth/auth.service';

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
        provideRouter([...routes, { path: 'docente', component: Vacio }]),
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
});
