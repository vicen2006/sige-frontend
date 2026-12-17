import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Notificacion } from '../../../core/notificaciones/notificaciones.models';
import { NotificacionesService } from '../../../core/notificaciones/notificaciones.service';
import { NotificacionItem } from './notificacion-item';

const AHORA = new Date(2026, 11, 17, 15, 0);

function notificacion(cambios: Partial<Notificacion> = {}): Notificacion {
  return {
    id: 1,
    destinatarioPersonaId: 7,
    tipoEvento: 'NOTA_REGISTRADA',
    contenido: 'Se registró una nota en Matemática.',
    estado: 'ENVIADA',
    fechaCreacion: new Date(2026, 11, 17, 13, 0).toISOString(),
    fechaLectura: null,
    ...cambios,
  };
}

describe('NotificacionItem', () => {
  const erroresMarcado = signal<ReadonlyMap<number, unknown>>(new Map());
  const marcarLeida = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(AHORA);
    erroresMarcado.set(new Map());
    marcarLeida.mockReset();
    TestBed.configureTestingModule({
      providers: [{ provide: NotificacionesService, useValue: { erroresMarcado, marcarLeida } }],
    });
  });

  afterEach(() => vi.useRealTimers());

  function crear(n: Notificacion) {
    const fixture: ComponentFixture<NotificacionItem> = TestBed.createComponent(NotificacionItem);
    fixture.componentRef.setInput('notificacion', n);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, boton: () => el.querySelector<HTMLButtonElement>('button.marcar') };
  }

  it('muestra el contenido tal cual y la fecha relativa en <time>', () => {
    const n = notificacion();
    const { el } = crear(n);
    expect(el.querySelector('.contenido')!.textContent).toContain('Se registró una nota en Matemática.');
    const time = el.querySelector('time')!;
    expect(time.textContent!.trim()).toBe('hace 2 horas');
    expect(time.getAttribute('datetime')).toBe(n.fechaCreacion);
    expect(time.title).toContain('2026');
  });

  it('una no leída tiene el texto "Sin leer", va en negrita y tiene el botón Marcar como leída', () => {
    const { el, boton } = crear(notificacion());
    expect(el.querySelector('.sr-only')!.textContent).toContain('Sin leer');
    expect(el.querySelector('.contenido')!.classList).toContain('font-bold');
    expect(boton()!.textContent!.trim()).toBe('Marcar como leída');
    expect(boton()!.type).toBe('button');
  });

  it('el botón se describe con el contenido de su fila', () => {
    const { el, boton } = crear(notificacion());
    const id = boton()!.getAttribute('aria-describedby')!;
    expect(el.querySelector(`#${id}`)!.textContent).toContain('Se registró una nota');
  });

  it('una leída no tiene "Sin leer" ni el botón', () => {
    const { el, boton } = crear(notificacion({ estado: 'LEIDA', fechaLectura: AHORA.toISOString() }));
    expect(el.textContent).not.toContain('Sin leer');
    expect(el.querySelector('.punto')).toBeNull();
    expect(el.querySelector('.contenido')!.classList).not.toContain('font-bold');
    expect(boton()).toBeNull();
  });

  it('pulsar el botón llama a marcarLeida con el id y deja el foco en la fila', () => {
    const { el, boton } = crear(notificacion({ id: 42 }));
    boton()!.click();
    expect(marcarLeida).toHaveBeenCalledWith(42);
    expect(document.activeElement).toBe(el.querySelector('.fila'));
  });

  it('un error de marcado se muestra junto a la fila', () => {
    const { fixture, el } = crear(notificacion({ id: 3 }));
    expect(el.querySelector('.error')).toBeNull();

    erroresMarcado.set(new Map([[3, new HttpErrorResponse({ status: 0 })]]));
    fixture.detectChanges();

    const error = el.querySelector('.error')!;
    expect(error.getAttribute('role')).toBe('alert');
    expect(error.textContent).toContain('No pudimos conectarnos. Revisa tu conexión e inténtalo de nuevo.');
    expect(error.querySelector('.icono-alerta')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('el error de otra notificación no se muestra aquí', () => {
    const { fixture, el } = crear(notificacion({ id: 3 }));
    erroresMarcado.set(new Map([[4, new HttpErrorResponse({ status: 0 })]]));
    fixture.detectChanges();
    expect(el.querySelector('.error')).toBeNull();
  });

  it('el icono es la campana y es decorativo', () => {
    const icono = crear(notificacion()).el.querySelector('.icono-campana')!;
    expect(icono.getAttribute('aria-hidden')).toBe('true');
  });
});
