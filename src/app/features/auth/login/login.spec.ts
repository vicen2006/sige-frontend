import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { Observable, of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../../../core/auth/sesion/auth.service';
import { Login } from './login';

function crear(motivo?: string, iniciarSesion: (u: string, p: string) => Observable<void> = () => of(undefined)) {
  const servicio = { iniciarSesion: vi.fn(iniciarSesion), rolActivo: () => ({ personaRolId: 7, rol: 'DOCENTE' }) };
  TestBed.configureTestingModule({
    providers: [
      { provide: AuthService, useValue: servicio },
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { queryParamMap: convertToParamMap(motivo ? { motivo } : {}) } },
      },
    ],
  });
  vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  const fixture: ComponentFixture<Login> = TestBed.createComponent(Login);
  fixture.detectChanges();
  return { fixture, servicio, el: fixture.nativeElement as HTMLElement };
}

function escribir(el: HTMLElement, id: string, valor: string): void {
  const campo = el.querySelector<HTMLInputElement>(`#${id}`)!;
  campo.value = valor;
  campo.dispatchEvent(new Event('input'));
}

function enviar(fixture: ComponentFixture<Login>): void {
  fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
  fixture.detectChanges();
}

describe('Login', () => {
  it('enviar vacío muestra los dos errores y no llama al servicio', () => {
    const { fixture, servicio, el } = crear();
    enviar(fixture);
    expect(el.textContent).toContain('Escribe tu usuario');
    expect(el.textContent).toContain('Escribe tu contraseña');
    expect(servicio.iniciarSesion).not.toHaveBeenCalled();
  });

  it('enviar vacío enfoca el primer campo inválido', () => {
    const { fixture, el } = crear();
    document.body.appendChild(el);
    enviar(fixture);
    expect(document.activeElement).toBe(el.querySelector('#usuario'));
    escribir(el, 'usuario', 'ana');
    enviar(fixture);
    expect(document.activeElement).toBe(el.querySelector('#password'));
    el.remove();
  });

  it('un usuario de solo espacios cuenta como vacío', () => {
    const { fixture, servicio, el } = crear();
    escribir(el, 'usuario', '   ');
    escribir(el, 'password', 'clave');
    enviar(fixture);
    expect(el.textContent).toContain('Escribe tu usuario');
    expect(servicio.iniciarSesion).not.toHaveBeenCalled();
  });

  it('un envío válido llama a iniciarSesion con el usuario recortado y la contraseña intacta', () => {
    const { fixture, servicio, el } = crear();
    escribir(el, 'usuario', '  ana  ');
    escribir(el, 'password', ' clave ');
    enviar(fixture);
    expect(servicio.iniciarSesion).toHaveBeenCalledWith('ana', ' clave ');
  });

  it('durante el envío el botón está deshabilitado y no se envía dos veces', () => {
    const pendiente = new Subject<void>();
    const { fixture, servicio, el } = crear(undefined, () => pendiente);
    escribir(el, 'usuario', 'ana');
    escribir(el, 'password', 'clave');
    enviar(fixture);
    const boton = el.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    expect(boton.disabled).toBe(true);
    expect(boton.textContent).toContain('Ingresando…');
    enviar(fixture);
    expect(servicio.iniciarSesion).toHaveBeenCalledTimes(1);
  });

  it('con error de credenciales conserva el usuario, vacía la contraseña y enfoca la contraseña', () => {
    const { fixture, el } = crear(undefined, () => throwError(() => new HttpErrorResponse({ status: 401 })));
    document.body.appendChild(el);
    escribir(el, 'usuario', 'ana');
    escribir(el, 'password', 'mala');
    enviar(fixture);
    expect(el.querySelector<HTMLInputElement>('#usuario')!.value).toBe('ana');
    expect(el.querySelector<HTMLInputElement>('#password')!.value).toBe('');
    expect(document.activeElement).toBe(el.querySelector('#password'));
    expect(el.querySelector('[role="alert"]')!.textContent).toContain('Usuario o contraseña incorrectos');
    el.remove();
  });

  it('?motivo=vencida muestra su aviso', () => {
    const { el } = crear('vencida');
    expect(el.textContent).toContain('Tu sesión terminó por tiempo');
  });

  it('?motivo=rechazada muestra su aviso', () => {
    const { el } = crear('rechazada');
    expect(el.textContent).toContain('Tu sesión ya no es válida');
  });

  it('un motivo desconocido no muestra nada', () => {
    const { el } = crear('otro');
    expect(el.querySelector('.aviso')).toBeNull();
  });

  it('el botón de contraseña la muestra y la oculta con aria-pressed', () => {
    const { fixture, el } = crear();
    const boton = el.querySelector<HTMLButtonElement>('.campo-password button')!;
    const campo = el.querySelector<HTMLInputElement>('#password')!;
    expect(campo.type).toBe('password');
    expect(boton.getAttribute('aria-pressed')).toBe('false');
    boton.click();
    fixture.detectChanges();
    expect(campo.type).toBe('text');
    expect(boton.getAttribute('aria-pressed')).toBe('true');
  });
});
