import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AuthService } from '../../../core/auth/sesion/auth.service';
import { DialogoAnular } from './anular-anotacion';

const URL_ANULAR = '/api/anotaciones/anotaciones/12/anular';

describe('AnularAnotacion (diálogo)', () => {
  let http: HttpTestingController;
  let resultados: boolean[];
  let alRechazo: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(() => {
    resultados = [];
    alRechazo = vi.fn<() => void>();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { personaRolActivo: signal(9) } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    document.querySelectorAll('.cdk-overlay-container').forEach((c) => (c.innerHTML = ''));
  });

  async function refrescar(): Promise<void> {
    TestBed.tick();
    await new Promise((r) => setTimeout(r));
    TestBed.tick();
  }

  async function abrir(): Promise<HTMLElement> {
    TestBed.inject(DialogoAnular)
      .abrir(12, alRechazo)
      .subscribe((r) => resultados.push(r));
    await refrescar();
    return document.querySelector<HTMLElement>('.cdk-overlay-container [role="dialog"]')!;
  }

  async function escribir(dialogo: HTMLElement, texto: string): Promise<void> {
    const area = dialogo.querySelector('textarea')!;
    area.value = texto;
    area.dispatchEvent(new Event('input'));
    await refrescar();
  }

  async function anular(dialogo: HTMLElement): Promise<void> {
    dialogo.querySelector<HTMLButtonElement>('button.anular')!.click();
    await refrescar();
  }

  function peticion(): TestRequest {
    return http.expectOne((r) => r.url === URL_ANULAR && r.method === 'PATCH');
  }

  it('tiene título, texto, campo con etiqueta y los dos botones', async () => {
    const dialogo = await abrir();
    expect(document.getElementById(dialogo.getAttribute('aria-labelledby')!)!.textContent!.trim()).toBe(
      'Anular anotación',
    );
    expect(document.getElementById(dialogo.getAttribute('aria-describedby')!)!.textContent!.trim()).toBe(
      'La anotación quedará como anulada y seguirá visible en el historial. Esta acción no se puede deshacer.',
    );
    const area = dialogo.querySelector('textarea')!;
    expect(dialogo.querySelector(`label[for="${area.id}"]`)!.textContent!.trim()).toBe('Motivo de la anulación');
    expect(dialogo.querySelector('button.anular')!.textContent!.trim()).toBe('Anular anotación');
    expect(dialogo.querySelector('button.cancelar')!.textContent!.trim()).toBe('Cancelar');
  });

  it('el foco inicial va al motivo', async () => {
    const dialogo = await abrir();
    expect(document.activeElement).toBe(dialogo.querySelector('textarea'));
  });

  it('el motivo es obligatorio: sin él no hay petición', async () => {
    const dialogo = await abrir();
    await escribir(dialogo, '   ');
    await anular(dialogo);
    expect(dialogo.querySelector('.error-campo')!.textContent!.trim()).toBe('Escribe el motivo de la anulación');
    http.expectNone(URL_ANULAR);
    expect(resultados).toEqual([]);
  });

  it('máximo 500, con contador; sobre el límite no se envía', async () => {
    const dialogo = await abrir();
    expect(dialogo.querySelector('.contador')!.textContent!.trim()).toBe('0 de 500 caracteres');
    await escribir(dialogo, 'a'.repeat(501));
    expect(dialogo.querySelector('.contador')!.textContent!.trim()).toBe('501 de 500 caracteres');
    await anular(dialogo);
    expect(dialogo.querySelector('.error-campo')!.textContent!.trim()).toBe(
      'El motivo no puede superar los 500 caracteres',
    );
    http.expectNone(URL_ANULAR);
  });

  it('Escape cierra sin petición', async () => {
    const dialogo = await abrir();
    await escribir(dialogo, 'Registrada por error');
    dialogo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
    await refrescar();
    expect(resultados).toEqual([false]);
    http.expectNone(URL_ANULAR);
  });

  it('Cancelar cierra sin petición', async () => {
    const dialogo = await abrir();
    dialogo.querySelector<HTMLButtonElement>('button.cancelar')!.click();
    expect(resultados).toEqual([false]);
  });

  it('con motivo envía el PATCH con el anulador del rol activo y cierra con true', async () => {
    const dialogo = await abrir();
    await escribir(dialogo, ' Registrada por error ');
    await anular(dialogo);
    expect(dialogo.querySelector('button.anular')!.textContent!.trim()).toBe('Anulando…');

    const req = peticion();
    expect(req.request.body).toEqual({ anuladorPersonaRolId: 9, motivo: 'Registrada por error' });
    req.flush(null, { status: 204, statusText: 'No Content' });
    await refrescar();
    expect(resultados).toEqual([true]);
  });

  it('un 422 muestra el mensaje, conserva el motivo, avisa el rechazo y no cierra', async () => {
    const dialogo = await abrir();
    await escribir(dialogo, 'Registrada por error');
    await anular(dialogo);
    peticion().flush({ mensaje: 'La anotación ya está anulada' }, { status: 422, statusText: 'Unprocessable' });
    await refrescar();

    expect(dialogo.querySelector('[role="alert"] .error-anular')!.textContent!.trim()).toBe(
      'La anotación ya está anulada',
    );
    expect(dialogo.querySelector('textarea')!.value).toBe('Registrada por error');
    expect(alRechazo).toHaveBeenCalledTimes(1);
    expect(resultados).toEqual([]);
  });

  it('un 404 muestra "No encontramos esta anotación"', async () => {
    const dialogo = await abrir();
    await escribir(dialogo, 'Motivo');
    await anular(dialogo);
    peticion().flush(null, { status: 404, statusText: 'Not Found' });
    await refrescar();
    expect(dialogo.querySelector('.error-anular')!.textContent!.trim()).toBe('No encontramos esta anotación');
    expect(alRechazo).not.toHaveBeenCalled();
  });
});
