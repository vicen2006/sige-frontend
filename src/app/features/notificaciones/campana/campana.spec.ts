import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Component } from '@angular/core';
import { Pantalla } from '../../../core/layout/pantalla';
import { EstadoCargaNotificaciones } from '../../../core/notificaciones/notificaciones.models';
import { NotificacionesService } from '../../../core/notificaciones/notificaciones.service';
import { Campana } from './campana';

@Component({ imports: [Campana], template: '<app-campana />' })
class ConCampana {}

@Component({ template: '' })
class Vacio {}

describe('Campana', () => {
  const esEscritorio = signal(true);
  const sinLeer = signal(0);
  const estado = signal<EstadoCargaNotificaciones>('inicial');
  const cargar = vi.fn();

  beforeEach(() => {
    esEscritorio.set(true);
    sinLeer.set(0);
    estado.set('inicial');
    cargar.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', component: ConCampana },
          { path: 'notificaciones', component: Vacio },
        ]),
        { provide: Pantalla, useValue: { esEscritorio: esEscritorio.asReadonly() } },
        { provide: NotificacionesService, useValue: { sinLeer, estado, cargar } },
      ],
    });
  });

  async function crear() {
    const harness = await RouterTestingHarness.create('/');
    const el = harness.fixture.nativeElement as HTMLElement;
    return {
      harness,
      campana: () => el.querySelector<HTMLElement>('.campana')!,
      contador: () => el.querySelector('.contador'),
    };
  }

  it('carga la lista al aparecer si aún no está cargada', async () => {
    await crear();
    expect(cargar).toHaveBeenCalledTimes(1);
  });

  it('no vuelve a cargar si la lista ya existe', async () => {
    estado.set('listo');
    await crear();
    expect(cargar).not.toHaveBeenCalled();
  });

  describe('contador', () => {
    it('muestra el número de no leídas', async () => {
      sinLeer.set(3);
      const { contador } = await crear();
      expect(contador()!.textContent!.trim()).toBe('3');
      expect(contador()!.getAttribute('aria-hidden')).toBe('true');
    });

    it('muestra 99 tal cual y "99+" desde 100', async () => {
      sinLeer.set(99);
      const { harness, contador } = await crear();
      expect(contador()!.textContent!.trim()).toBe('99');
      sinLeer.set(100);
      harness.detectChanges();
      expect(contador()!.textContent!.trim()).toBe('99+');
    });

    it('se oculta en 0', async () => {
      const { harness, contador } = await crear();
      expect(contador()).toBeNull();
      sinLeer.set(1);
      harness.detectChanges();
      expect(contador()).not.toBeNull();
      sinLeer.set(0);
      harness.detectChanges();
      expect(contador()).toBeNull();
    });
  });

  describe('nombre accesible', () => {
    it('incluye la cantidad de no leídas', async () => {
      sinLeer.set(3);
      const { campana } = await crear();
      expect(campana().getAttribute('aria-label')).toBe('Notificaciones, 3 sin leer');
    });

    it('con más de 99 dice el número real', async () => {
      sinLeer.set(120);
      const { campana } = await crear();
      expect(campana().getAttribute('aria-label')).toBe('Notificaciones, 120 sin leer');
    });

    it('sin no leídas es "Notificaciones"', async () => {
      const { campana } = await crear();
      expect(campana().getAttribute('aria-label')).toBe('Notificaciones');
    });
  });

  it('en escritorio es un botón', async () => {
    const { campana } = await crear();
    expect(campana().tagName).toBe('BUTTON');
    expect(campana().getAttribute('type')).toBe('button');
  });

  it('en móvil es un enlace que navega a /notificaciones', async () => {
    esEscritorio.set(false);
    const { harness, campana } = await crear();
    expect(campana().tagName).toBe('A');
    expect(campana().getAttribute('href')).toBe('/notificaciones');

    campana().click();
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/notificaciones');
  });
});
