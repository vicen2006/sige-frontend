import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, Subject } from 'rxjs';
import { vi } from 'vitest';
import { NombrePersona } from '../../core/personas/personas.models';
import { PersonasService } from '../../core/personas/personas.service';
import { LIMITADOR_NOMBRES, PersonaNombre } from './persona-nombre';

const NOMBRE: NombrePersona = {
  personaId: 12,
  nombres: 'María José',
  apellidos: 'de la Fuente Rojas',
  nombreCompleto: 'María José de la Fuente Rojas',
  nombreLista: 'de la Fuente Rojas, María José',
};

const OTRO: NombrePersona = {
  personaId: 20,
  nombres: 'Pedro',
  apellidos: 'Soto',
  nombreCompleto: 'Pedro Soto',
  nombreLista: 'Soto, Pedro',
};

describe('PersonaNombre', () => {
  let respuestas: Subject<NombrePersona>[];
  let servicio: {
    porPersonaId: ReturnType<typeof vi.fn>;
    porPersonaRolId: ReturnType<typeof vi.fn>;
    porEstudianteId: ReturnType<typeof vi.fn>;
  };

  function nuevaRespuesta(): Observable<NombrePersona> {
    const respuesta = new Subject<NombrePersona>();
    respuestas.push(respuesta);
    return respuesta;
  }

  beforeEach(() => {
    respuestas = [];
    servicio = {
      porPersonaId: vi.fn(nuevaRespuesta),
      porPersonaRolId: vi.fn(nuevaRespuesta),
      porEstudianteId: vi.fn(nuevaRespuesta),
    };
    TestBed.configureTestingModule({ providers: [{ provide: PersonasService, useValue: servicio }] });
  });

  /**
   * El recurso publica su valor fuera del ciclo síncrono: hay que dejar correr las microtareas antes de mirar el DOM.
   * No sirve `whenStable()`: mientras la respuesta simulada siga abierta, la carga cuenta como tarea pendiente.
   */
  async function refrescar(fixture: ComponentFixture<PersonaNombre>): Promise<void> {
    TestBed.tick();
    await new Promise((listo) => setTimeout(listo));
    fixture.detectChanges();
  }

  async function crear(entradas: Record<string, number | boolean>): Promise<ComponentFixture<PersonaNombre>> {
    const fixture = TestBed.createComponent(PersonaNombre);
    for (const [nombre, valor] of Object.entries(entradas)) fixture.componentRef.setInput(nombre, valor);
    await refrescar(fixture);
    return fixture;
  }

  async function resolver(fixture: ComponentFixture<PersonaNombre>, nombre: NombrePersona): Promise<void> {
    const respuesta = respuestas[respuestas.length - 1];
    respuesta.next(nombre);
    respuesta.complete();
    await refrescar(fixture);
  }

  const el = (fixture: ComponentFixture<PersonaNombre>) => fixture.nativeElement as HTMLElement;

  it.each([
    ['personaId', 'porPersonaId'],
    ['personaRolId', 'porPersonaRolId'],
    ['estudianteId', 'porEstudianteId'],
  ] as const)('resuelve con %s', async (entrada, metodo) => {
    const fixture = await crear({ [entrada]: 5 });
    expect(servicio[metodo]).toHaveBeenCalledWith(5);
    await resolver(fixture, NOMBRE);
    expect(el(fixture).querySelector('.nombre')!.textContent!.trim()).toBe('María José de la Fuente Rojas');
  });

  it('muestra el esqueleto mientras carga', async () => {
    const fixture = await crear({ personaId: 12 });
    expect(el(fixture).querySelector('.esqueleto')).not.toBeNull();
    expect(el(fixture).querySelector('.sr-only')!.textContent!.trim()).toBe('Cargando nombre…');
    expect(el(fixture).querySelector('.nombre')).toBeNull();
  });

  it('al terminar muestra avatar y nombre', async () => {
    const fixture = await crear({ personaId: 12 });
    await resolver(fixture, NOMBRE);
    expect(el(fixture).querySelector('.esqueleto')).toBeNull();
    expect(el(fixture).querySelector('app-avatar')!.textContent!.trim()).toBe('MF');
    expect(el(fixture).querySelector('.nombre')!.textContent!.trim()).toBe('María José de la Fuente Rojas');
  });

  it('en falla muestra "Persona sin nombre" con el motivo en title', async () => {
    const fixture = await crear({ personaRolId: 30 });
    respuestas[0].error(new HttpErrorResponse({ status: 404 }));
    await refrescar(fixture);
    const falla = el(fixture).querySelector('.falla')!;
    expect(falla.textContent!.trim()).toBe('Persona sin nombre');
    expect(falla.getAttribute('title')).toBe('No encontramos lo que buscas.');
    expect(el(fixture).querySelector('app-avatar')).toBeNull();
  });

  it('al cambiar el id vuelve a resolver', async () => {
    const fixture = await crear({ personaId: 12 });
    await resolver(fixture, NOMBRE);

    fixture.componentRef.setInput('personaId', 20);
    await refrescar(fixture);
    expect(servicio.porPersonaId).toHaveBeenLastCalledWith(20);
    expect(el(fixture).querySelector('.esqueleto')).not.toBeNull();

    await resolver(fixture, OTRO);
    expect(el(fixture).querySelector('.nombre')!.textContent!.trim()).toBe('Pedro Soto');
  });

  it('en espera no pide el nombre y muestra el esqueleto; al salir de espera lo pide', async () => {
    const fixture = await crear({ estudianteId: 5, enEspera: true });
    expect(servicio.porEstudianteId).not.toHaveBeenCalled();
    expect(el(fixture).querySelector('.esqueleto')).not.toBeNull();

    fixture.componentRef.setInput('enEspera', false);
    await refrescar(fixture);
    expect(servicio.porEstudianteId).toHaveBeenCalledWith(5);
    await resolver(fixture, NOMBRE);
    expect(el(fixture).querySelector('.nombre')!.textContent!.trim()).toBe('María José de la Fuente Rojas');
  });

  it('con LIMITADOR_NOMBRES provisto, el pedido pasa por el limitador', async () => {
    const limitar = vi.fn(<T>(fuente: Observable<T>) => fuente);
    TestBed.configureTestingModule({ providers: [{ provide: LIMITADOR_NOMBRES, useValue: { limitar } }] });
    const fixture = await crear({ estudianteId: 5 });
    expect(limitar).toHaveBeenCalledTimes(1);
    await resolver(fixture, NOMBRE);
    expect(el(fixture).querySelector('.nombre')!.textContent!.trim()).toBe('María José de la Fuente Rojas');
  });

  it('con conAvatar en false solo muestra el nombre', async () => {
    const fixture = await crear({ personaId: 12, conAvatar: false });
    await resolver(fixture, NOMBRE);
    expect(el(fixture).querySelector('app-avatar')).toBeNull();
    expect(el(fixture).querySelector('.nombre')!.textContent!.trim()).toBe('María José de la Fuente Rojas');
  });
});
