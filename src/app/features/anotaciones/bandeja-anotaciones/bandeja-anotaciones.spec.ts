import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { Anotacion } from '../../../core/anotaciones/anotaciones.models';
import { Pagina } from '../../../core/http/pagina';
import { NombrePersona } from '../../../core/personas/personas.models';
import { PersonasService } from '../../../core/personas/personas.service';
import { BandejaAnotaciones } from './bandeja-anotaciones';

const URL_LISTAR = '/api/anotaciones/anotaciones';

function nombre(personaId: number, nombreCompleto: string): NombrePersona {
  const [nombres, apellidos] = nombreCompleto.split(' ');
  return { personaId, nombres, apellidos, nombreCompleto, nombreLista: `${apellidos}, ${nombres}` };
}

function anotacion(id: number, cambios: Partial<Anotacion> = {}): Anotacion {
  return {
    id,
    estudianteId: 30,
    autorPersonaRolId: 4,
    categoria: 'NEGATIVA',
    gravedad: 'LEVE',
    descripcion: `Descripción ${id}`,
    fechaCreacion: '2026-12-17T10:30:00',
    estado: 'VIGENTE',
    motivoAnulacion: null,
    ...cambios,
  };
}

function pagina(contenido: Anotacion[], totalElementos = contenido.length): Pagina<Anotacion> {
  return { contenido, pagina: 0, tamano: 20, totalElementos, totalPaginas: Math.ceil(totalElementos / 20) };
}

describe('BandejaAnotaciones', () => {
  let http: HttpTestingController;
  let personas: { porPersonaId: ReturnType<typeof vi.fn>; porPersonaRolId: ReturnType<typeof vi.fn>; porEstudianteId: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    personas = {
      porPersonaId: vi.fn((id: number) => of(nombre(id, 'Ana Pérez'))),
      porPersonaRolId: vi.fn(() => of(nombre(4, 'Luis Soto'))),
      porEstudianteId: vi.fn(() => of(nombre(12, 'Sofía Rojas'))),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'anotaciones', component: BandejaAnotaciones }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PersonasService, useValue: personas },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function abrir(url = '/anotaciones') {
    const harness = await RouterTestingHarness.create(url);
    const el = harness.fixture.nativeElement as HTMLElement;
    return { harness, el };
  }

  function peticion(): TestRequest {
    return http.expectOne((r) => r.url === URL_LISTAR);
  }

  async function responder(harness: RouterTestingHarness, cuerpo: Pagina<Anotacion>): Promise<void> {
    peticion().flush(cuerpo);
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  it('tiene el título "Anotaciones"', async () => {
    const { el } = await abrir();
    expect(el.querySelector('h1')!.textContent!.trim()).toBe('Anotaciones');
    peticion().flush(pagina([]));
  });

  it('la vista por defecto pide solo las vigentes, página 0 y tamaño 20', async () => {
    await abrir();
    const params = peticion().request.params;
    expect(params.get('estado')).toBe('VIGENTE');
    expect(params.get('page')).toBe('0');
    expect(params.get('size')).toBe('20');
    expect(params.keys().sort()).toEqual(['estado', 'page', 'size']);
  });

  describe('cargando', () => {
    it('muestra el esqueleto con tantas filas como el tamaño, con máximo 10', async () => {
      const { el } = await abrir();
      const carga = el.querySelector('app-estado-carga')!;
      expect(carga.querySelectorAll('.fila')).toHaveLength(10);
      expect(carga.textContent).toContain('Cargando anotaciones…');
      peticion().flush(pagina([]));
    });
  });

  describe('vacío', () => {
    it('sin filtros muestra "Aún no hay anotaciones vigentes"', async () => {
      const { harness, el } = await abrir();
      await responder(harness, pagina([]));
      const vacio = el.querySelector('app-estado-vacio')!;
      expect(vacio.querySelector('h2')!.textContent!.trim()).toBe('Aún no hay anotaciones vigentes');
      expect(vacio.textContent).toContain('Cuando se registren anotaciones, aparecerán aquí.');
      expect(el.querySelector('table')).toBeNull();
    });
  });

  describe('error', () => {
    it('muestra "No pudimos cargar las anotaciones" y Reintentar vuelve a pedir', async () => {
      const { harness, el } = await abrir();
      peticion().flush(null, { status: 0, statusText: 'Unknown Error' });
      await harness.fixture.whenStable();
      harness.detectChanges();

      const error = el.querySelector('app-estado-error')!;
      expect(error.querySelector('h2')!.textContent!.trim()).toBe('No pudimos cargar las anotaciones');

      error.querySelector<HTMLButtonElement>('button')!.click();
      harness.detectChanges();
      expect(el.querySelector('app-estado-carga')).not.toBeNull();
      await responder(harness, pagina([anotacion(1)]));
      expect(el.querySelectorAll('tbody tr')).toHaveLength(1);
    });

    it('un 403 muestra el mensaje de describirError, sin Reintentar', async () => {
      const { harness, el } = await abrir();
      peticion().flush(null, { status: 403, statusText: 'Forbidden' });
      await harness.fixture.whenStable();
      harness.detectChanges();

      const error = el.querySelector('app-estado-error')!;
      expect(error.querySelector('p')!.textContent!.trim()).not.toBe('');
      expect(error.querySelector('button')).toBeNull();
    });
  });

  describe('tabla', () => {
    it('muestra una fila por anotación en el orden del backend', async () => {
      const { harness, el } = await abrir();
      await responder(
        harness,
        pagina([
          anotacion(3, { fechaCreacion: '2026-12-17T10:30:00' }),
          anotacion(1, { fechaCreacion: '2026-12-01T08:00:00' }),
          anotacion(2, { fechaCreacion: '2026-12-10T09:15:00' }),
        ]),
      );
      const fechas = Array.from(el.querySelectorAll('tbody .fecha time'), (t) => t.textContent!.trim());
      expect(fechas).toEqual(['17-12-2026 10:30', '01-12-2026 08:00', '10-12-2026 09:15']);
    });

    it('tiene las columnas de la spec', async () => {
      const { harness, el } = await abrir();
      await responder(harness, pagina([anotacion(1)]));
      const columnas = Array.from(el.querySelectorAll('thead th'), (th) => th.textContent!.trim());
      expect(columnas).toEqual(['Estudiante', 'Autor', 'Categoría', 'Gravedad', 'Estado', 'Fecha']);
      expect(el.querySelectorAll('thead th[scope="col"]')).toHaveLength(6);
    });

    it('resuelve el estudiante por estudianteId y el autor por personaRolId', async () => {
      const { harness, el } = await abrir();
      await responder(harness, pagina([anotacion(1, { estudianteId: 30, autorPersonaRolId: 4 })]));
      expect(personas.porEstudianteId).toHaveBeenCalledWith(30);
      expect(personas.porPersonaRolId).toHaveBeenCalledWith(4);
      expect(el.querySelector('tbody .estudiante')!.textContent).toContain('Sofía Rojas');
      expect(el.querySelector('tbody .autor')!.textContent).toContain('Luis Soto');
    });

    it('muestra categoría, estado y fecha con etiquetas en español', async () => {
      const { harness, el } = await abrir();
      await responder(harness, pagina([anotacion(1, { categoria: 'ACADEMICA', gravedad: null })]));
      const fila = el.querySelector('tbody tr')!;
      expect(fila.querySelector('.categoria')!.textContent!.trim()).toBe('Académica');
      expect(fila.querySelector('.estado')!.textContent!.trim()).toBe('Vigente');
      expect(fila.querySelector('.fecha time')!.getAttribute('datetime')).toBe('2026-12-17T10:30:00');
    });

    it('GRAVE y GRAVISIMA llevan texto, icono y rojo de alerta; LEVE solo texto', async () => {
      const { harness, el } = await abrir();
      await responder(
        harness,
        pagina([anotacion(1, { gravedad: 'GRAVE' }), anotacion(2, { gravedad: 'GRAVISIMA' }), anotacion(3)]),
      );
      const celdas = el.querySelectorAll('tbody .gravedad');
      expect(celdas[0].textContent!.trim()).toBe('Grave');
      expect(celdas[0].querySelector('.icono-alerta')!.getAttribute('aria-hidden')).toBe('true');
      expect(celdas[0].querySelector('.text-sige-rojo-alerta')).not.toBeNull();
      expect(celdas[1].textContent!.trim()).toBe('Gravísima');
      expect(celdas[1].querySelector('.icono-alerta')).not.toBeNull();
      expect(celdas[2].textContent!.trim()).toBe('Leve');
      expect(celdas[2].querySelector('.icono-alerta')).toBeNull();
      expect(celdas[2].querySelector('.text-sige-rojo-alerta')).toBeNull();
    });

    it('sin gravedad muestra "—" y "No aplica" para lectores de pantalla', async () => {
      const { harness, el } = await abrir();
      await responder(harness, pagina([anotacion(1, { categoria: 'POSITIVA', gravedad: null })]));
      const celda = el.querySelector('tbody .gravedad')!;
      expect(celda.querySelector('[aria-hidden="true"]')!.textContent).toBe('—');
      expect(celda.querySelector('.sr-only')!.textContent).toBe('No aplica');
    });

    it('una ANULADA lleva la etiqueta "Anulada", sin tachar', async () => {
      const { harness, el } = await abrir();
      await responder(harness, pagina([anotacion(1, { estado: 'ANULADA', motivoAnulacion: 'Error de registro' })]));
      const fila = el.querySelector('tbody tr')!;
      expect(fila.querySelector('.etiqueta-anulada')!.textContent!.trim()).toBe('Anulada');
      expect(fila.querySelector('s, del, .line-through')).toBeNull();
    });

    it('nunca usa el rojo de marca', async () => {
      const { harness, el } = await abrir();
      await responder(harness, pagina([anotacion(1, { gravedad: 'GRAVISIMA' })]));
      expect(el.innerHTML).not.toContain('rojo-marca');
    });
  });
});
