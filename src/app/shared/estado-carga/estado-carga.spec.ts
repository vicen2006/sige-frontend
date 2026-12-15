import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EstadoCarga } from './estado-carga';

function crear(entradas: { filas?: number; etiqueta?: string } = {}) {
  const fixture: ComponentFixture<EstadoCarga> = TestBed.createComponent(EstadoCarga);
  if (entradas.filas !== undefined) fixture.componentRef.setInput('filas', entradas.filas);
  if (entradas.etiqueta !== undefined) fixture.componentRef.setInput('etiqueta', entradas.etiqueta);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('EstadoCarga', () => {
  it('dibuja 3 filas por defecto', () => {
    expect(crear().querySelectorAll('.fila')).toHaveLength(3);
  });

  it('dibuja la cantidad de filas pedida', () => {
    expect(crear({ filas: 5 }).querySelectorAll('.fila')).toHaveLength(5);
    expect(crear({ filas: 1 }).querySelectorAll('.fila')).toHaveLength(1);
  });

  it('se anuncia como estado', () => {
    expect(crear().querySelector('[role="status"]')).not.toBeNull();
  });

  it('la etiqueta accesible por defecto es "Cargando…"', () => {
    const estado = crear().querySelector('[role="status"]')!;
    expect(estado.textContent!.trim()).toBe('Cargando…');
  });

  it('usa la etiqueta pedida', () => {
    const estado = crear({ etiqueta: 'Cargando notas…' }).querySelector('[role="status"]')!;
    expect(estado.textContent!.trim()).toBe('Cargando notas…');
  });

  it('las filas de esqueleto quedan ocultas para lectores de pantalla', () => {
    expect(crear().querySelector('.filas')!.getAttribute('aria-hidden')).toBe('true');
  });
});
