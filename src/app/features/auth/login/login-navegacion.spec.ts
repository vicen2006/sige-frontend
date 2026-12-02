import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Login } from './login';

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
const DOS_ROLES = [...UN_ROL, { personaRolId: 9, rol: 'APODERADO' }];

async function ingresar(url: string, roles: { personaRolId: number; rol: string }[]) {
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl(url, Login);
  const el = harness.routeNativeElement as HTMLElement;
  const escribir = (id: string, valor: string) => {
    const campo = el.querySelector<HTMLInputElement>(`#${id}`)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
  };
  escribir('usuario', 'ana');
  escribir('password', 'clave');
  el.querySelector('form')!.dispatchEvent(new Event('submit'));

  const http = TestBed.inject(HttpTestingController);
  http.expectOne('/api/identidad/auth/login').flush({
    token: crearToken(roles),
    tipo: 'Bearer',
    personaId: 12,
    usuario: 'ana',
    roles: roles.map((r) => r.rol),
  });
  await harness.fixture.whenStable();
  return TestBed.inject(Router).url;
}

describe('Login: navegación tras ingresar', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'login', component: Login },
          { path: 'docente', component: Vacio },
          { path: 'docente/notas', component: Vacio },
          { path: 'elegir-rol', component: Vacio },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
  });

  it('un rol sin retorno va al inicio del rol', async () => {
    expect(await ingresar('/login', UN_ROL)).toBe('/docente');
  });

  it('un rol con retorno válido va al retorno', async () => {
    expect(await ingresar('/login?retorno=/docente/notas', UN_ROL)).toBe('/docente/notas');
  });

  it('un rol con retorno externo lo ignora y va al inicio del rol', async () => {
    expect(await ingresar('/login?retorno=https://sitio.com', UN_ROL)).toBe('/docente');
  });

  it('varios roles sin retorno van a /elegir-rol', async () => {
    expect(await ingresar('/login', DOS_ROLES)).toBe('/elegir-rol');
  });

  it('varios roles con retorno van a /elegir-rol conservándolo', async () => {
    expect(await ingresar('/login?retorno=/docente/notas', DOS_ROLES)).toBe(
      '/elegir-rol?retorno=%2Fdocente%2Fnotas',
    );
  });
});
