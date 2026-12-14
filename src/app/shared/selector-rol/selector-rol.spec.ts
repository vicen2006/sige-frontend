import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RolSesion } from '../../core/auth/auth.models';
import { SelectorRol } from './selector-rol';

function crear(roles: RolSesion[]) {
  const fixture: ComponentFixture<SelectorRol> = TestBed.createComponent(SelectorRol);
  fixture.componentRef.setInput('roles', roles);
  const elegidos: number[] = [];
  fixture.componentInstance.elegido.subscribe((id) => elegidos.push(id));
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const botones = Array.from(el.querySelectorAll<HTMLButtonElement>('button'));
  return { fixture, el, botones, elegidos };
}

function titulos(botones: HTMLButtonElement[]): string[] {
  return botones.map((b) => b.querySelector('.titulo')!.textContent!.trim());
}

describe('SelectorRol', () => {
  it('dibuja un botón por rol, en el orden fijo', () => {
    const { botones } = crear([
      { personaRolId: 3, rol: 'ESTUDIANTE' },
      { personaRolId: 5, rol: 'DOCENTE' },
      { personaRolId: 8, rol: 'DIRECTIVO' },
    ]);
    expect(titulos(botones)).toEqual(['Directivo', 'Docente', 'Estudiante']);
  });

  it('cada opción muestra su frase', () => {
    const { botones } = crear([{ personaRolId: 5, rol: 'DOCENTE' }]);
    expect(botones[0].textContent).toContain('Evalúa, registra anotaciones y se comunica con los apoderados.');
  });

  it('emite el personaRolId al hacer clic', () => {
    const { botones, elegidos } = crear([
      { personaRolId: 5, rol: 'DOCENTE' },
      { personaRolId: 9, rol: 'APODERADO' },
    ]);
    botones[1].click();
    expect(elegidos).toEqual([9]);
  });

  // El navegador activa un <button> nativo con Enter y con espacio (dispara `click`).
  // jsdom no simula esa activación, así que se comprueba que cada opción sea un botón nativo
  // habilitado, alcanzable con Tab, que emite con `click`. El recorrido real con teclado se
  // verifica en el navegador (paso 6).
  it('se activa con Enter y con espacio: cada opción es un botón nativo habilitado y enfocable', () => {
    const { botones, elegidos } = crear([
      { personaRolId: 5, rol: 'DOCENTE' },
      { personaRolId: 9, rol: 'APODERADO' },
    ]);
    for (const boton of botones) {
      expect(boton.tagName).toBe('BUTTON');
      expect(boton.type).toBe('button');
      expect(boton.disabled).toBe(false);
      expect(boton.tabIndex).toBe(0);
    }
    botones[0].click();
    expect(elegidos).toEqual([5]);
  });

  it('muestra una sola vez un rol repetido y emite el de menor personaRolId', () => {
    const { botones, elegidos } = crear([
      { personaRolId: 12, rol: 'DOCENTE' },
      { personaRolId: 4, rol: 'DOCENTE' },
    ]);
    expect(botones).toHaveLength(1);
    botones[0].click();
    expect(elegidos).toEqual([4]);
  });

  it('el icono es decorativo', () => {
    const { el } = crear([{ personaRolId: 5, rol: 'DOCENTE' }]);
    const icono = el.querySelector<HTMLElement>('.icono')!;
    expect(icono.getAttribute('aria-hidden')).toBe('true');
    expect(icono.style.getPropertyValue('--icono')).toContain('/iconos-ui/notebook-pen.svg');
  });
});
