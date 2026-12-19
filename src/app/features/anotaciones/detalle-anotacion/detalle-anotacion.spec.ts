import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { vi } from 'vitest';
import { Anotacion } from '../../../core/anotaciones/anotaciones.models';
import { RolSesion } from '../../../core/auth/auth.models';
import { AuthService } from '../../../core/auth/sesion/auth.service';
import { NombrePersona } from '../../../core/personas/personas.models';
import { PersonasService } from '../../../core/personas/personas.service';
import { ConfirmacionSalida } from '../../../shared/confirmar-salida/confirmar-salida';
import { DetalleAnotacion } from './detalle-anotacion';

const URL = '/api/anotaciones/anotaciones';

function anotacion(cambios: Partial<Anotacion> = {}): Anotacion {
  return {
    id: 12,
    estudianteId: 30,
    autorPersonaRolId: 4,
    categoria: 'NEGATIVA',
    gravedad: 'LEVE',
    descripcion: 'Llegó tarde.',
    fechaCreacion: '2026-12-17T10:30:00',
    estado: 'VIGENTE',
    motivoAnulacion: null,
    ...cambios,
  };
}

function nombre(personaId: number): NombrePersona {
  return { personaId, nombres: 'Ana', apellidos: 'Pérez', nombreCompleto: 'Ana Pérez', nombreLista: 'Pérez, Ana' };
}

@Component({
  imports: [DetalleAnotacion],
  template: `
    <app-detalle-anotacion
      [anotacionId]="anotacionId()"
      [cargada]="cargada()"
      (cerrar)="cierres = cierres + 1"
      (actualizada)="actualizaciones = actualizaciones + 1"
    />
  `,
})
class Anfitrion {
  readonly anotacionId = signal<number | null>(12);
  readonly cargada = signal<Anotacion | undefined>(anotacion());
  cierres = 0;
  actualizaciones = 0;
}

describe('DetalleAnotacion (modificar descripción)', () => {
  let http: HttpTestingController;
  let rolActivo: ReturnType<typeof signal<RolSesion | null>>;
  let respuestaSalida: Subject<boolean>;
  let preguntar: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    rolActivo = signal<RolSesion | null>({ personaRolId: 4, rol: 'DOCENTE' });
    // Una respuesta nueva por pregunta, como el diálogo real (que emite una sola vez).
    preguntar = vi.fn(() => (respuestaSalida = new Subject<boolean>()));
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideLocationMocks(),
        { provide: AuthService, useValue: { rolActivo, personaRolActivo: () => rolActivo()?.personaRolId ?? null } },
        {
          provide: PersonasService,
          useValue: { porEstudianteId: () => of(nombre(1)), porPersonaRolId: () => of(nombre(2)) },
        },
        { provide: ConfirmacionSalida, useValue: { preguntar } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    document.querySelectorAll('.cdk-overlay-container').forEach((c) => (c.innerHTML = ''));
  });

  async function refrescar(fixture: ComponentFixture<Anfitrion>): Promise<void> {
    fixture.detectChanges();
    TestBed.tick();
    await new Promise((r) => setTimeout(r));
    fixture.detectChanges();
  }

  async function crear(cargada: Anotacion | undefined = anotacion()) {
    const fixture = TestBed.createComponent(Anfitrion);
    fixture.componentInstance.cargada.set(cargada);
    await refrescar(fixture);
    return { fixture, anfitrion: fixture.componentInstance };
  }

  const panel = () => document.querySelector<HTMLElement>('.cdk-overlay-container [role="dialog"]')!;
  const en = <T extends HTMLElement = HTMLElement>(selector: string) => panel().querySelector<T>(selector);

  async function editar(fixture: ComponentFixture<Anfitrion>, texto: string): Promise<void> {
    en<HTMLButtonElement>('.modificar')!.click();
    await refrescar(fixture);
    const area = en<HTMLTextAreaElement>('textarea')!;
    area.value = texto;
    area.dispatchEvent(new Event('input'));
    await refrescar(fixture);
  }

  function patch(): TestRequest {
    return http.expectOne((r) => r.url === `${URL}/12` && r.method === 'PATCH');
  }

  describe('permisos', () => {
    it.each([
      ['DOCENTE autor', { personaRolId: 4, rol: 'DOCENTE' }, anotacion(), true],
      ['DOCENTE no autor', { personaRolId: 9, rol: 'DOCENTE' }, anotacion(), false],
      ['INSPECTOR', { personaRolId: 9, rol: 'INSPECTOR' }, anotacion(), true],
      ['DIRECTIVO', { personaRolId: 4, rol: 'DIRECTIVO' }, anotacion(), false],
      ['ANULADA', { personaRolId: 9, rol: 'INSPECTOR' }, anotacion({ estado: 'ANULADA', motivoAnulacion: 'x' }), false],
    ] as const)('%s → %s', async (_, rol, cargada, ve) => {
      rolActivo.set(rol);
      await crear(cargada);
      expect(en('.modificar') !== null).toBe(ve);
    });
  });

  it('"Modificar descripción" cambia la descripción por un textarea con el texto actual y el contador', async () => {
    const { fixture } = await crear();
    en<HTMLButtonElement>('.modificar')!.click();
    await refrescar(fixture);

    expect(en('.descripcion')).toBeNull();
    expect(en('.modificar')).toBeNull();
    const area = en<HTMLTextAreaElement>('textarea')!;
    expect(area.value).toBe('Llegó tarde.');
    expect(panel().querySelector(`label[for="${area.id}"]`)!.textContent!.trim()).toBe('Descripción');
    expect(en('.contador')!.textContent!.trim()).toBe('12 de 1000 caracteres');
    expect(document.activeElement).toBe(area);
  });

  it('sin cambios no se puede guardar', async () => {
    const { fixture } = await crear();
    await editar(fixture, 'Llegó tarde.  ');
    expect(en<HTMLButtonElement>('.guardar-edicion')!.disabled).toBe(true);
  });

  it('vacía o sobre 1000 muestra el error y no envía', async () => {
    const { fixture } = await crear();
    await editar(fixture, '   ');
    en<HTMLButtonElement>('.guardar-edicion')!.click();
    await refrescar(fixture);
    expect(en('.error-campo')!.textContent!.trim()).toBe('Escribe una descripción');

    const area = en<HTMLTextAreaElement>('textarea')!;
    area.value = 'a'.repeat(1001);
    area.dispatchEvent(new Event('input'));
    await refrescar(fixture);
    en<HTMLButtonElement>('.guardar-edicion')!.click();
    await refrescar(fixture);
    expect(en('.error-campo')!.textContent!.trim()).toBe('La descripción no puede superar los 1000 caracteres');
    http.expectNone((r) => r.method === 'PATCH');
  });

  it('guardar envía el PATCH, emite actualizada, avisa y vuelve a pedir la anotación', async () => {
    const { fixture, anfitrion } = await crear();
    await editar(fixture, '  Llegó tarde dos veces. ');
    en<HTMLButtonElement>('.guardar-edicion')!.click();
    await refrescar(fixture);
    expect(en<HTMLButtonElement>('.guardar-edicion')!.textContent!.trim()).toBe('Guardando…');

    const req = patch();
    expect(req.request.body).toEqual({ modificadorPersonaRolId: 4, descripcion: 'Llegó tarde dos veces.' });
    req.flush(null, { status: 204, statusText: 'No Content' });
    await refrescar(fixture);

    expect(anfitrion.actualizaciones).toBe(1);
    expect(en('[role="status"] .aviso')!.textContent!.trim()).toBe('Descripción actualizada');
    http.expectOne(`${URL}/12`).flush(anotacion({ descripcion: 'Llegó tarde dos veces.' }));
    await refrescar(fixture);
    expect(en('.descripcion')!.textContent!.trim()).toBe('Llegó tarde dos veces.');
  });

  it('un 422 muestra el mensaje, conserva el texto y vuelve a pedir la anotación', async () => {
    const { fixture, anfitrion } = await crear();
    await editar(fixture, 'Texto nuevo');
    en<HTMLButtonElement>('.guardar-edicion')!.click();
    await refrescar(fixture);
    patch().flush({ mensaje: 'La anotación ya fue anulada' }, { status: 422, statusText: 'Unprocessable' });
    await refrescar(fixture);

    expect(en('[role="alert"] .error-edicion')!.textContent!.trim()).toBe('La anotación ya fue anulada');
    expect(en<HTMLTextAreaElement>('textarea')!.value).toBe('Texto nuevo');
    expect(anfitrion.actualizaciones).toBe(0);
    http.expectOne(`${URL}/12`).flush(anotacion());
    await refrescar(fixture);
    expect(en<HTMLTextAreaElement>('textarea')!.value).toBe('Texto nuevo');
  });

  it('un 404 muestra "No encontramos esta anotación"', async () => {
    const { fixture } = await crear();
    await editar(fixture, 'Texto nuevo');
    en<HTMLButtonElement>('.guardar-edicion')!.click();
    await refrescar(fixture);
    patch().flush(null, { status: 404, statusText: 'Not Found' });
    await refrescar(fixture);
    expect(en('.error-edicion')!.textContent!.trim()).toBe('No encontramos esta anotación');
  });

  it('Cancelar vuelve a la descripción sin guardar ni preguntar', async () => {
    const { fixture } = await crear();
    await editar(fixture, 'Texto nuevo');
    en<HTMLButtonElement>('.cancelar-edicion')!.click();
    await refrescar(fixture);
    expect(en('.descripcion')!.textContent!.trim()).toBe('Llegó tarde.');
    expect(preguntar).not.toHaveBeenCalled();
  });

  describe('anular', () => {
    it('"Anular" aparece junto a "Modificar descripción" solo con permiso', async () => {
      rolActivo.set({ personaRolId: 9, rol: 'DOCENTE' });
      await crear();
      expect(en('.anular')).toBeNull();
    });

    it('al anular bien muestra "Anotación anulada", emite actualizada y vuelve a pedir la anotación', async () => {
      const { fixture, anfitrion } = await crear();
      en<HTMLButtonElement>('.acciones .anular')!.click();
      await refrescar(fixture);

      const dialogo = document.querySelectorAll<HTMLElement>('.cdk-overlay-container [role="dialog"]')[1];
      const area = dialogo.querySelector('textarea')!;
      area.value = 'Registrada por error';
      area.dispatchEvent(new Event('input'));
      await refrescar(fixture);
      dialogo.querySelector<HTMLButtonElement>('button.anular')!.click();
      await refrescar(fixture);

      http
        .expectOne((r) => r.url === `${URL}/12/anular` && r.method === 'PATCH')
        .flush(null, { status: 204, statusText: 'No Content' });
      await refrescar(fixture);
      expect(anfitrion.actualizaciones).toBe(1);
      expect(en('[role="status"] .aviso')!.textContent!.trim()).toBe('Anotación anulada');

      http.expectOne(`${URL}/12`).flush(anotacion({ estado: 'ANULADA', motivoAnulacion: 'Registrada por error' }));
      await refrescar(fixture);
      expect(en('.acciones')).toBeNull();
      expect(en('.motivo')!.textContent!.trim()).toBe('Registrada por error');
      expect(document.activeElement).toBe(panel());
    });
  });

  describe('cerrar con cambios', () => {
    it('sin cambios, Cerrar cierra sin preguntar', async () => {
      const { fixture, anfitrion } = await crear();
      en<HTMLButtonElement>('.modificar')!.click();
      await refrescar(fixture);
      en<HTMLButtonElement>('.cerrar')!.click();
      expect(preguntar).not.toHaveBeenCalled();
      expect(anfitrion.cierres).toBe(1);
    });

    it('Cerrar pregunta; "Seguir editando" no cierra y "Salir sin guardar" sí', async () => {
      const { fixture, anfitrion } = await crear();
      await editar(fixture, 'Texto nuevo');

      en<HTMLButtonElement>('.cerrar')!.click();
      respuestaSalida.next(false);
      expect(anfitrion.cierres).toBe(0);
      expect(en<HTMLTextAreaElement>('textarea')!.value).toBe('Texto nuevo');

      en<HTMLButtonElement>('.cerrar')!.click();
      respuestaSalida.next(true);
      expect(preguntar).toHaveBeenCalledTimes(2);
      expect(anfitrion.cierres).toBe(1);
    });

    it('Escape también pregunta', async () => {
      const { fixture } = await crear();
      await editar(fixture, 'Texto nuevo');
      panel().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(preguntar).toHaveBeenCalledTimes(1);
    });

    it('Atrás (la URL pierde la anotación) pregunta; "Seguir editando" vuelve hacia adelante', async () => {
      const { fixture, anfitrion } = await crear();
      await editar(fixture, 'Texto nuevo');
      const adelante = vi.spyOn(TestBed.inject(Location), 'forward');

      anfitrion.anotacionId.set(null);
      await refrescar(fixture);
      expect(preguntar).toHaveBeenCalledTimes(1);
      expect(panel()).not.toBeNull();

      respuestaSalida.next(false);
      expect(adelante).toHaveBeenCalled();
      anfitrion.anotacionId.set(12);
      await refrescar(fixture);
      expect(en<HTMLTextAreaElement>('textarea')!.value).toBe('Texto nuevo');
    });

    it('Atrás con "Salir sin guardar" cierra el panel', async () => {
      const { fixture, anfitrion } = await crear();
      await editar(fixture, 'Texto nuevo');

      anfitrion.anotacionId.set(null);
      await refrescar(fixture);
      respuestaSalida.next(true);
      await refrescar(fixture);
      expect(panel()).toBeNull();
    });
  });
});
