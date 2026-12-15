import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EstadoError } from './estado-error';

function crear(error: unknown, titulo?: string) {
  const fixture: ComponentFixture<EstadoError> = TestBed.createComponent(EstadoError);
  fixture.componentRef.setInput('error', error);
  if (titulo !== undefined) fixture.componentRef.setInput('titulo', titulo);
  let reintentos = 0;
  fixture.componentInstance.reintentar.subscribe(() => reintentos++);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return { el, reintentos: () => reintentos, boton: () => el.querySelector<HTMLButtonElement>('button.reintentar') };
}

describe('EstadoError', () => {
  it('usa el mensaje de describirError', () => {
    const { el } = crear(new HttpErrorResponse({ status: 422, error: { mensaje: 'La fecha no puede ser futura.' } }));
    expect(el.querySelector('p')!.textContent!.trim()).toBe('La fecha no puede ser futura.');
  });

  it('con error de conexión muestra Reintentar y emite reintentar al pulsarlo', () => {
    const { el, boton, reintentos } = crear(new HttpErrorResponse({ status: 0 }));
    expect(el.querySelector('p')!.textContent!.trim()).toBe(
      'No pudimos conectarnos. Revisa tu conexión e inténtalo de nuevo.',
    );
    expect(boton()!.textContent!.trim()).toBe('Reintentar');
    expect(boton()!.type).toBe('button');
    boton()!.click();
    expect(reintentos()).toBe(1);
  });

  it('con un 500 muestra Reintentar', () => {
    expect(crear(new HttpErrorResponse({ status: 500 })).boton()).not.toBeNull();
  });

  it('con 401, 403 y 404 no muestra Reintentar', () => {
    for (const status of [401, 403, 404]) {
      expect(crear(new HttpErrorResponse({ status })).boton()).toBeNull();
    }
  });

  it('el contenedor tiene role="alert"', () => {
    expect(crear(new HttpErrorResponse({ status: 0 })).el.querySelector('[role="alert"]')).not.toBeNull();
  });

  it('el título por defecto es "No pudimos cargar esto"', () => {
    expect(crear(new Error('boom')).el.querySelector('h2')!.textContent!.trim()).toBe('No pudimos cargar esto');
  });

  it('el título personalizado reemplaza al de por defecto', () => {
    const { el } = crear(new Error('boom'), 'No pudimos cargar las notas');
    expect(el.querySelector('h2')!.textContent!.trim()).toBe('No pudimos cargar las notas');
  });

  it('el icono es decorativo y va en el rojo de alerta', () => {
    const icono = crear(new Error('boom')).el.querySelector('.icono')!;
    expect(icono.getAttribute('aria-hidden')).toBe('true');
    expect(icono.classList).toContain('text-sige-rojo-alerta');
  });
});
