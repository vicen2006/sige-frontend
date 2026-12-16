import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AVATAR_TEXTO, colorAvatar } from '../avatar';
import { Avatar, TamanoAvatar } from './avatar';

function crear(entradas: { personaId?: number; tamano?: TamanoAvatar; conEtiqueta?: boolean } = {}) {
  const fixture: ComponentFixture<Avatar> = TestBed.createComponent(Avatar);
  fixture.componentRef.setInput('personaId', entradas.personaId ?? 12);
  fixture.componentRef.setInput('nombres', 'María José');
  fixture.componentRef.setInput('apellidos', 'de la Fuente Rojas');
  if (entradas.tamano !== undefined) fixture.componentRef.setInput('tamano', entradas.tamano);
  if (entradas.conEtiqueta !== undefined) fixture.componentRef.setInput('conEtiqueta', entradas.conEtiqueta);
  fixture.detectChanges();
  return (fixture.nativeElement as HTMLElement).querySelector('span')!;
}

/** Convierte "#RRGGBB" a "rgb(r, g, b)", como lo devuelve `style`. */
function rgb(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
}

describe('Avatar', () => {
  it('muestra las iniciales', () => {
    expect(crear().textContent!.trim()).toBe('MF');
  });

  it('usa el color del personaId y el texto del kit', () => {
    const span = crear({ personaId: 12 });
    expect(span.style.backgroundColor).toBe(rgb(colorAvatar(12)));
    expect(span.style.color).toBe(rgb(AVATAR_TEXTO));
  });

  it('el mismo personaId da el mismo color', () => {
    expect(crear({ personaId: 7 }).style.backgroundColor).toBe(crear({ personaId: 7 }).style.backgroundColor);
  });

  it('por defecto es decorativo', () => {
    const span = crear();
    expect(span.getAttribute('aria-hidden')).toBe('true');
    expect(span.getAttribute('role')).toBeNull();
    expect(span.getAttribute('aria-label')).toBeNull();
  });

  it('con conEtiqueta se expone como imagen con el nombre completo', () => {
    const span = crear({ conEtiqueta: true });
    expect(span.getAttribute('role')).toBe('img');
    expect(span.getAttribute('aria-label')).toBe('María José de la Fuente Rojas');
    expect(span.getAttribute('aria-hidden')).toBeNull();
  });

  it('por defecto es mediano (32 px)', () => {
    expect(crear().classList).toContain('size-8');
  });

  it.each([
    ['sm', 'size-6'],
    ['md', 'size-8'],
    ['lg', 'size-10'],
  ] as const)('el tamaño %s usa %s', (tamano, clase) => {
    const span = crear({ tamano });
    expect(span.classList).toContain(clase);
    for (const otra of ['size-6', 'size-8', 'size-10'].filter((c) => c !== clase)) {
      expect(span.classList).not.toContain(otra);
    }
  });
});
