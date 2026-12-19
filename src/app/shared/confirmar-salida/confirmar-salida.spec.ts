import { TestBed } from '@angular/core/testing';
import { ConfirmacionSalida } from './confirmar-salida';

describe('ConfirmacionSalida', () => {
  let respuestas: boolean[];

  beforeEach(() => {
    respuestas = [];
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach((c) => (c.innerHTML = ''));
  });

  async function abrir(): Promise<HTMLElement> {
    TestBed.inject(ConfirmacionSalida)
      .preguntar()
      .subscribe((r) => respuestas.push(r));
    TestBed.tick();
    await new Promise((r) => setTimeout(r));
    return document.querySelector<HTMLElement>('.cdk-overlay-container [role="alertdialog"]')!;
  }

  it('es un alertdialog con el texto como nombre y dos botones', async () => {
    const dialogo = await abrir();
    expect(dialogo).not.toBeNull();
    const titulo = document.getElementById(dialogo.getAttribute('aria-labelledby')!)!;
    expect(titulo.textContent!.trim()).toBe('Tienes cambios sin guardar. ¿Quieres salir igual?');
    expect(dialogo.querySelector('.seguir')!.textContent!.trim()).toBe('Seguir editando');
    expect(dialogo.querySelector('.salir')!.textContent!.trim()).toBe('Salir sin guardar');
  });

  it('el foco empieza en "Seguir editando"', async () => {
    const dialogo = await abrir();
    expect(document.activeElement).toBe(dialogo.querySelector('.seguir'));
  });

  it('"Seguir editando" responde false', async () => {
    const dialogo = await abrir();
    dialogo.querySelector<HTMLButtonElement>('.seguir')!.click();
    expect(respuestas).toEqual([false]);
  });

  it('"Salir sin guardar" responde true', async () => {
    const dialogo = await abrir();
    dialogo.querySelector<HTMLButtonElement>('.salir')!.click();
    expect(respuestas).toEqual([true]);
  });

  it('Escape responde false (sigue editando)', async () => {
    const dialogo = await abrir();
    dialogo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
    await new Promise((r) => setTimeout(r));
    expect(respuestas).toEqual([false]);
  });
});
