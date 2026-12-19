import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject } from 'rxjs';
import { vi } from 'vitest';
import { ConfirmacionSalida } from '../../shared/confirmar-salida/confirmar-salida';
import { avisarAlRecargar, ConCambiosSinGuardar, salidaSinGuardarGuard } from './salida-sin-guardar.guard';

const cambios = signal(false);

@Component({ template: '<p>formulario</p>' })
class Formulario implements ConCambiosSinGuardar {
  constructor() {
    avisarAlRecargar(() => cambios());
  }

  tieneCambiosSinGuardar(): boolean {
    return cambios();
  }
}

@Component({ template: '<p>otra</p>' })
class Otra {}

describe('salidaSinGuardarGuard', () => {
  let respuesta: Subject<boolean>;
  let preguntar: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    cambios.set(false);
    respuesta = new Subject<boolean>();
    preguntar = vi.fn(() => respuesta);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'formulario', component: Formulario, canDeactivate: [salidaSinGuardarGuard] },
          { path: 'otra', component: Otra },
        ]),
        { provide: ConfirmacionSalida, useValue: { preguntar } },
      ],
    });
  });

  async function salir(): Promise<boolean> {
    await RouterTestingHarness.create('/formulario');
    return TestBed.inject(Router).navigateByUrl('/otra');
  }

  it('sin cambios sale directo, sin preguntar', async () => {
    expect(await salir()).toBe(true);
    expect(preguntar).not.toHaveBeenCalled();
    expect(TestBed.inject(Router).url).toBe('/otra');
  });

  it('con cambios pregunta; "Seguir editando" cancela la navegación', async () => {
    await RouterTestingHarness.create('/formulario');
    cambios.set(true);
    const navegacion = TestBed.inject(Router).navigateByUrl('/otra');
    await new Promise((r) => setTimeout(r));
    expect(preguntar).toHaveBeenCalledTimes(1);

    respuesta.next(false);
    respuesta.complete();
    expect(await navegacion).toBe(false);
    expect(TestBed.inject(Router).url).toBe('/formulario');
  });

  it('con cambios, "Salir sin guardar" permite la navegación', async () => {
    await RouterTestingHarness.create('/formulario');
    cambios.set(true);
    const navegacion = TestBed.inject(Router).navigateByUrl('/otra');
    await new Promise((r) => setTimeout(r));

    respuesta.next(true);
    respuesta.complete();
    expect(await navegacion).toBe(true);
    expect(TestBed.inject(Router).url).toBe('/otra');
  });
});

describe('avisarAlRecargar', () => {
  beforeEach(() => {
    cambios.set(false);
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  function descargar(): Event {
    const evento = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(evento);
    return evento;
  }

  it('sin cambios no activa el aviso', () => {
    TestBed.createComponent(Formulario);
    expect(descargar().defaultPrevented).toBe(false);
  });

  it('con cambios activa el aviso', () => {
    TestBed.createComponent(Formulario);
    cambios.set(true);
    expect(descargar().defaultPrevented).toBe(true);
  });

  it('al destruir la página deja de avisar', () => {
    const fixture = TestBed.createComponent(Formulario);
    cambios.set(true);
    fixture.destroy();
    expect(descargar().defaultPrevented).toBe(false);
  });
});
