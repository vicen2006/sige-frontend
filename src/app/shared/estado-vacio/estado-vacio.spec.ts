import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EstadoVacio } from './estado-vacio';

function crear(entradas: { icono?: string } = {}) {
  const fixture: ComponentFixture<EstadoVacio> = TestBed.createComponent(EstadoVacio);
  fixture.componentRef.setInput('titulo', 'Aún no hay notas');
  fixture.componentRef.setInput('mensaje', 'Cuando el docente registre una nota, aparecerá aquí.');
  if (entradas.icono !== undefined) fixture.componentRef.setInput('icono', entradas.icono);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

@Component({
  imports: [EstadoVacio],
  template: `
    <app-estado-vacio titulo="Sin anotaciones" mensaje="Este curso no tiene anotaciones.">
      <button type="button">Registrar anotación</button>
    </app-estado-vacio>
  `,
})
class ConAccion {}

describe('EstadoVacio', () => {
  it('muestra el título y el mensaje', () => {
    const el = crear();
    expect(el.querySelector('h2')!.textContent!.trim()).toBe('Aún no hay notas');
    expect(el.querySelector('p')!.textContent!.trim()).toBe('Cuando el docente registre una nota, aparecerá aquí.');
  });

  it('sin icono no dibuja ninguno', () => {
    expect(crear().querySelector('.icono')).toBeNull();
  });

  it('con icono dibuja el del kit, decorativo', () => {
    const icono = crear({ icono: 'search' }).querySelector<HTMLElement>('.icono')!;
    expect(icono.getAttribute('aria-hidden')).toBe('true');
    expect(icono.style.getPropertyValue('--icono')).toContain('/iconos-ui/search.svg');
  });

  it('muestra el contenido proyectado', () => {
    const fixture = TestBed.createComponent(ConAccion);
    fixture.detectChanges();
    const boton = (fixture.nativeElement as HTMLElement).querySelector('app-estado-vacio .accion button');
    expect(boton?.textContent!.trim()).toBe('Registrar anotación');
  });
});
