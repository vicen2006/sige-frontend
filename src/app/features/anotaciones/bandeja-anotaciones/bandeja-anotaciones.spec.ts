import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { filter, firstValueFrom, last, of, take } from 'rxjs';
import { Anotacion } from '../../../core/anotaciones/anotaciones.models';
import { Pagina } from '../../../core/http/pagina';
import { AuthService } from '../../../core/auth/sesion/auth.service';
import { Pantalla } from '../../../core/layout/pantalla';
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

  const esEscritorio = signal(true);

  beforeEach(() => {
    esEscritorio.set(true);
    personas = {
      porPersonaId: vi.fn((id: number) => of(nombre(id, 'Ana Pérez'))),
      porPersonaRolId: vi.fn(() => of(nombre(4, 'Luis Soto'))),
      porEstudianteId: vi.fn(() => of(nombre(12, 'Sofía Rojas'))),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'anotaciones', component: BandejaAnotaciones }]),
        // Historial en memoria: Location.back() funciona como el botón Atrás.
        provideLocationMocks(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PersonasService, useValue: personas },
        { provide: Pantalla, useValue: { esEscritorio: esEscritorio.asReadonly() } },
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

  /**
   * Resuelve al terminar la `cantidad`-ésima navegación desde ahora. Con una petición pendiente
   * `whenStable()` no termina, así que se espera al router.
   */
  function navegaciones(cantidad = 1): Promise<unknown> {
    return firstValueFrom(
      TestBed.inject(Router).events.pipe(
        filter((e) => e instanceof NavigationEnd),
        take(cantidad),
        last(),
      ),
    );
  }

  /** Ejecuta una acción que navega y deja la pantalla al día. */
  async function tras(harness: RouterTestingHarness, accion: () => void): Promise<void> {
    const fin = navegaciones();
    accion();
    await fin;
    harness.detectChanges();
  }

  function peticion(): TestRequest {
    return http.expectOne((r) => r.url === URL_LISTAR);
  }

  async function responder(harness: RouterTestingHarness, cuerpo: Pagina<Anotacion>): Promise<void> {
    await responderA(harness, peticion(), cuerpo);
  }

  /** Como `responder`, para una petición que el test ya sacó de la cola para revisarla. */
  async function responderA(harness: RouterTestingHarness, req: TestRequest, cuerpo: Pagina<Anotacion>): Promise<void> {
    req.flush(cuerpo);
    // No `whenStable()`: con otra petición pendiente (el detalle) no terminaría.
    harness.detectChanges();
    await new Promise((r) => setTimeout(r));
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

  describe('filtros y URL', () => {
    const url = () => TestBed.inject(Router).url;

    it('lee los filtros de la URL al entrar', async () => {
      await abrir('/anotaciones?estado=TODAS&categoria=NEGATIVA&gravedad=GRAVE&desde=2026-03-01');
      const params = peticion().request.params;
      expect(params.has('estado')).toBe(false);
      expect(params.get('categoria')).toBe('NEGATIVA');
      expect(params.get('gravedad')).toBe('GRAVE');
      expect(params.get('desde')).toBe('2026-03-01');
    });

    it('cambiar un filtro cambia la URL y hace la petición', async () => {
      const { harness, el } = await abrir();
      await responder(harness, pagina([anotacion(1)]));

      const estado = el.querySelector<HTMLSelectElement>('select.estado')!;
      await tras(harness, () => {
        estado.value = 'TODAS';
        estado.dispatchEvent(new Event('change'));
      });

      expect(url()).toBe('/anotaciones?estado=TODAS');
      expect(peticion().request.params.has('estado')).toBe(false);
    });

    it('elegir una gravedad deja categoria=NEGATIVA en la URL y en la petición', async () => {
      const { harness, el } = await abrir();
      await responder(harness, pagina([anotacion(1)]));

      const gravedad = el.querySelector<HTMLSelectElement>('select.gravedad')!;
      await tras(harness, () => {
        gravedad.selectedIndex = [...gravedad.options].findIndex((o) => o.textContent!.trim() === 'Leve');
        gravedad.dispatchEvent(new Event('change'));
      });

      expect(url()).toBe('/anotaciones?categoria=NEGATIVA&gravedad=LEVE');
      const params = peticion().request.params;
      expect(params.get('categoria')).toBe('NEGATIVA');
      expect(params.get('gravedad')).toBe('LEVE');
    });

    it('una gravedad sin categoría en la URL se corrige a NEGATIVA sin dejar historial', async () => {
      const corregida = navegaciones(2);
      await abrir('/anotaciones?gravedad=GRAVE');
      await corregida;
      expect(url()).toBe('/anotaciones?categoria=NEGATIVA&gravedad=GRAVE');
      // Misma consulta antes y después de corregir: una sola petición.
      expect(peticion().request.params.get('categoria')).toBe('NEGATIVA');
    });

    it('un valor inválido en la URL se quita con replaceUrl', async () => {
      const router = TestBed.inject(Router);
      const navegar = vi.spyOn(router, 'navigate');
      const corregida = navegaciones(2);
      await abrir('/anotaciones?estado=BORRADA&categoria=POSITIVA');
      await corregida;

      expect(url()).toBe('/anotaciones?categoria=POSITIVA');
      expect(navegar).toHaveBeenCalledWith([], expect.objectContaining({ replaceUrl: true }));
      expect(peticion().request.params.get('estado')).toBe('VIGENTE');
    });

    it('con desde posterior a hasta no pide y muestra el mensaje bajo el campo', async () => {
      const { el } = await abrir('/anotaciones?desde=2026-06-02&hasta=2026-06-01');
      http.expectNone((r) => r.url === URL_LISTAR);
      expect(el.querySelector('.error-rango')!.textContent!.trim()).toBe('La fecha inicial debe ser anterior a la final');
      expect(el.querySelector('app-estado-carga')).toBeNull();
    });

    it('vacío con filtros: otro texto y Limpiar filtros vuelve a la vista por defecto', async () => {
      const { harness, el } = await abrir('/anotaciones?estado=ANULADA');
      await responder(harness, pagina([]));

      const vacio = el.querySelector('app-estado-vacio')!;
      expect(vacio.querySelector('h2')!.textContent!.trim()).toBe('Ninguna anotación coincide con los filtros');
      expect(vacio.textContent).toContain('Prueba con otros filtros o límpialos.');

      await tras(harness, () => vacio.querySelector<HTMLButtonElement>('button.limpiar-vacio')!.click());
      expect(url()).toBe('/anotaciones');
      expect(peticion().request.params.get('estado')).toBe('VIGENTE');
    });

    it('Limpiar filtros de la barra deja la URL sin parámetros', async () => {
      const { harness, el } = await abrir('/anotaciones?categoria=POSITIVA&estudiante=30');
      await responder(harness, pagina([anotacion(1, { categoria: 'POSITIVA', gravedad: null })]));

      await tras(harness, () => el.querySelector<HTMLButtonElement>('app-filtros-anotaciones button.limpiar')!.click());
      expect(url()).toBe('/anotaciones');
      peticion().flush(pagina([]));
    });

    it('quitar el filtro de estudiante lo saca de la URL', async () => {
      const { harness, el } = await abrir('/anotaciones?estado=TODAS&estudiante=30');
      await responder(harness, pagina([anotacion(1)]));

      await tras(harness, () => el.querySelector<HTMLButtonElement>('button.quitar-estudiante')!.click());
      expect(url()).toBe('/anotaciones?estado=TODAS');
      expect(peticion().request.params.has('estudianteId')).toBe(false);
    });
  });

  describe('paginación', () => {
    const url = () => TestBed.inject(Router).url;

    /** Página `numero` (1-based) de un total de 135 anotaciones. */
    function paginaDe135(numero: number, tamano = 20): Pagina<Anotacion> {
      const totalPaginas = Math.ceil(135 / tamano);
      const enEsta = numero < totalPaginas ? tamano : 135 - (totalPaginas - 1) * tamano;
      const contenido = Array.from({ length: enEsta }, (_, i) => anotacion((numero - 1) * tamano + i + 1));
      return { contenido, pagina: numero - 1, tamano, totalElementos: 135, totalPaginas };
    }

    const rango = (el: HTMLElement) => el.querySelector('app-paginacion .rango')!.textContent!.replace(/\s+/g, ' ').trim();

    it('muestra el rango de la primera página y Siguiente pasa a la segunda', async () => {
      const { harness, el } = await abrir();
      await responder(harness, paginaDe135(1));
      expect(rango(el)).toBe('Mostrando 1–20 de 135 anotaciones');
      expect(el.querySelectorAll('tbody tr')).toHaveLength(20);

      await tras(harness, () => el.querySelector<HTMLButtonElement>('app-paginacion button.siguiente')!.click());
      expect(url()).toBe('/anotaciones?pagina=2');
      const segunda = peticion();
      expect(segunda.request.params.get('page')).toBe('1');
      await responderA(harness, segunda, paginaDe135(2));
      expect(rango(el)).toBe('Mostrando 21–40 de 135 anotaciones');
    });

    it('Siguiente y Anterior cambian la URL y la petición', async () => {
      const { harness, el } = await abrir('/anotaciones?pagina=3');
      const primera = peticion();
      expect(primera.request.params.get('page')).toBe('2');
      await responderA(harness, primera, paginaDe135(3));
      expect(rango(el)).toBe('Mostrando 41–60 de 135 anotaciones');

      await tras(harness, () => el.querySelector<HTMLButtonElement>('app-paginacion button.anterior')!.click());
      expect(url()).toBe('/anotaciones?pagina=2');
      const segunda = peticion();
      expect(segunda.request.params.get('page')).toBe('1');
      await responderA(harness, segunda, paginaDe135(2));
      expect(rango(el)).toBe('Mostrando 21–40 de 135 anotaciones');
    });

    it('la última página muestra el resto', async () => {
      const { harness, el } = await abrir('/anotaciones?pagina=7');
      await responder(harness, paginaDe135(7));
      expect(rango(el)).toBe('Mostrando 121–135 de 135 anotaciones');
      expect(el.querySelectorAll('tbody tr')).toHaveLength(15);
      expect(el.querySelector('app-paginacion button.siguiente')!.getAttribute('aria-disabled')).toBe('true');
    });

    it.each([50, 100])('elegir tamaño %i vuelve a la página 1 y pide ese tamaño', async (tamano) => {
      const { harness, el } = await abrir('/anotaciones?pagina=3&estado=TODAS');
      await responder(harness, paginaDe135(3));

      const selector = el.querySelector<HTMLSelectElement>('app-paginacion select')!;
      await tras(harness, () => {
        selector.value = String(tamano);
        selector.dispatchEvent(new Event('change'));
      });
      expect(url()).toBe(`/anotaciones?estado=TODAS&tamano=${tamano}`);
      const req = peticion();
      expect(req.request.params.get('page')).toBe('0');
      expect(req.request.params.get('size')).toBe(String(tamano));
      await responderA(harness, req, paginaDe135(1, tamano));
      expect(el.querySelectorAll('tbody tr')).toHaveLength(tamano === 50 ? 50 : 100);
    });

    it('cambiar un filtro vuelve a la página 1 y conserva el tamaño', async () => {
      const { harness, el } = await abrir('/anotaciones?pagina=3&tamano=50');
      await responder(harness, paginaDe135(3, 50));

      const estado = el.querySelector<HTMLSelectElement>('select.estado')!;
      await tras(harness, () => {
        estado.value = 'ANULADA';
        estado.dispatchEvent(new Event('change'));
      });
      expect(url()).toBe('/anotaciones?estado=ANULADA&tamano=50');
      expect(peticion().request.params.get('page')).toBe('0');
    });

    it('una página fuera de rango se corrige a la última con replaceUrl', async () => {
      const navegar = vi.spyOn(TestBed.inject(Router), 'navigate');
      const { harness, el } = await abrir('/anotaciones?pagina=12');
      const fueraDeRango = peticion();
      expect(fueraDeRango.request.params.get('page')).toBe('11');

      const corregida = navegaciones();
      fueraDeRango.flush({ contenido: [], pagina: 11, tamano: 20, totalElementos: 135, totalPaginas: 7 });
      await corregida;
      harness.detectChanges();

      expect(url()).toBe('/anotaciones?pagina=7');
      expect(navegar).toHaveBeenCalledWith([], expect.objectContaining({ replaceUrl: true }));
      // Mientras se corrige no aparece el vacío: sigue el esqueleto.
      expect(el.querySelector('app-estado-vacio')).toBeNull();
      expect(el.querySelector('app-estado-carga')).not.toBeNull();

      const ultima = peticion();
      expect(ultima.request.params.get('page')).toBe('6');
      await responderA(harness, ultima, paginaDe135(7));
      expect(rango(el)).toBe('Mostrando 121–135 de 135 anotaciones');
    });

    it('sin resultados una página alta no se corrige: se ve el vacío', async () => {
      const { harness, el } = await abrir('/anotaciones?pagina=4&estado=ANULADA');
      await responder(harness, { contenido: [], pagina: 3, tamano: 20, totalElementos: 0, totalPaginas: 0 });
      expect(url()).toBe('/anotaciones?pagina=4&estado=ANULADA');
      expect(el.querySelector('app-estado-vacio')).not.toBeNull();
      expect(el.querySelector('app-paginacion')).toBeNull();
    });
  });

  describe('detalle', () => {
    const url = () => TestBed.inject(Router).url;
    const panel = () => document.querySelector<HTMLElement>('[role="dialog"]');
    const fila = (el: HTMLElement, id: number) => el.querySelector<HTMLTableRowElement>(`tr[data-anotacion="${id}"]`)!;
    const urlDetalle = (id: number) => `/api/anotaciones/anotaciones/${id}`;

    function escape(): void {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    }

    async function conTabla(ruta = '/anotaciones') {
      const { harness, el } = await abrir(ruta);
      await responder(
        harness,
        pagina([
          anotacion(1, { descripcion: 'Llegó tarde tres veces.' }),
          anotacion(2, { estado: 'ANULADA', motivoAnulacion: 'Se registró en el curso equivocado.' }),
        ]),
      );
      return { harness, el };
    }

    /** Deja correr `afterNextRender` (foco) tras un cambio. */
    async function asentar(harness: RouterTestingHarness): Promise<void> {
      harness.detectChanges();
      await new Promise((r) => setTimeout(r));
      harness.detectChanges();
    }

    it('un clic en la fila abre el panel con la anotación cargada, sin pedirla', async () => {
      const { harness, el } = await conTabla();
      await tras(harness, () => fila(el, 1).click());

      expect(url()).toBe('/anotaciones?anotacion=1');
      http.expectNone(urlDetalle(1));
      expect(panel()).not.toBeNull();
      expect(panel()!.querySelector('.descripcion')!.textContent).toContain('Llegó tarde tres veces.');
    });

    it('el panel es un diálogo modal con nombre', async () => {
      const { harness, el } = await conTabla();
      await tras(harness, () => fila(el, 1).click());

      const dialogo = panel()!;
      expect(dialogo.getAttribute('aria-modal')).toBe('true');
      const titulo = document.getElementById(dialogo.getAttribute('aria-labelledby')!)!;
      expect(titulo.textContent!.trim()).toBe('Anotación');
    });

    it.each(['Enter', ' '])('la tecla "%s" sobre la fila abre el panel', async (tecla) => {
      const { harness, el } = await conTabla();
      const objetivo = fila(el, 1);
      expect(objetivo.tabIndex).toBe(0);
      await tras(harness, () => objetivo.dispatchEvent(new KeyboardEvent('keydown', { key: tecla, bubbles: true })));
      expect(url()).toBe('/anotaciones?anotacion=1');
    });

    it('Enter sobre "Ver solo a este estudiante" no abre el panel', async () => {
      const { el } = await conTabla();
      el.querySelector('tbody button.ver-estudiante')!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
      );
      expect(url()).toBe('/anotaciones');
    });

    it('abrir conserva filtros, página y tamaño', async () => {
      const { harness, el } = await abrir('/anotaciones?estado=TODAS&pagina=2&tamano=50');
      await responder(harness, { ...pagina([anotacion(7)]), pagina: 1, tamano: 50, totalElementos: 60, totalPaginas: 2 });
      await tras(harness, () => fila(el, 7).click());
      expect(url()).toBe('/anotaciones?estado=TODAS&pagina=2&tamano=50&anotacion=7');
    });

    it('muestra el motivo de anulación de una ANULADA', async () => {
      const { harness, el } = await conTabla();
      await tras(harness, () => fila(el, 2).click());
      expect(panel()!.querySelector('.etiqueta-anulada')!.textContent!.trim()).toBe('Anulada');
      expect(panel()!.querySelector('.motivo')!.textContent).toContain('Se registró en el curso equivocado.');
    });

    it('desde la URL la pide fresca aunque esté en la página', async () => {
      const { harness } = await conTabla('/anotaciones?anotacion=1');
      http.expectOne(urlDetalle(1)).flush(anotacion(1, { descripcion: 'Versión del servidor.' }));
      await asentar(harness);
      expect(panel()!.querySelector('.descripcion')!.textContent).toContain('Versión del servidor.');
    });

    it('desde la URL pide la anotación por id si no está en la página', async () => {
      const { harness } = await abrir('/anotaciones?anotacion=99');
      peticion().flush(pagina([anotacion(1)]));
      harness.detectChanges();

      const req = http.expectOne(urlDetalle(99));
      expect(req.request.method).toBe('GET');
      req.flush(anotacion(99, { descripcion: 'Anotación de otra página.' }));
      await asentar(harness);
      expect(panel()!.querySelector('.descripcion')!.textContent).toContain('Anotación de otra página.');
    });

    it('un 404 muestra "No encontramos esta anotación"', async () => {
      const { harness } = await abrir('/anotaciones?anotacion=99');
      peticion().flush(pagina([anotacion(1)]));
      harness.detectChanges();
      http.expectOne(urlDetalle(99)).flush(null, { status: 404, statusText: 'Not Found' });
      await asentar(harness);
      expect(panel()!.querySelector('.no-encontrada')!.textContent!.trim()).toBe('No encontramos esta anotación');
    });

    it('otro error muestra EstadoError y Reintentar vuelve a pedir', async () => {
      const { harness } = await abrir('/anotaciones?anotacion=99');
      peticion().flush(pagina([anotacion(1)]));
      harness.detectChanges();
      http.expectOne(urlDetalle(99)).flush(null, { status: 500, statusText: 'Error' });
      await asentar(harness);

      const error = panel()!.querySelector('app-estado-error')!;
      expect(error.querySelector('h2')!.textContent!.trim()).toBe('No pudimos cargar la anotación');
      error.querySelector<HTMLButtonElement>('button')!.click();
      harness.detectChanges();
      http.expectOne(urlDetalle(99)).flush(anotacion(99));
      await asentar(harness);
      expect(panel()!.querySelector('.descripcion')).not.toBeNull();
    });

    it('Escape cierra el panel y el foco vuelve a la fila', async () => {
      const { harness, el } = await conTabla();
      fila(el, 1).focus();
      await tras(harness, () => fila(el, 1).click());
      await asentar(harness);
      expect(panel()!.contains(document.activeElement)).toBe(true);

      await tras(harness, escape);
      await asentar(harness);
      expect(url()).toBe('/anotaciones');
      expect(panel()).toBeNull();
      expect(document.activeElement).toBe(fila(el, 1));
    });

    it('Cerrar cierra el panel y el foco vuelve a la fila', async () => {
      const { harness, el } = await conTabla();
      await tras(harness, () => fila(el, 2).click());
      const cerrar = panel()!.querySelector<HTMLButtonElement>('button.cerrar')!;
      expect(cerrar.textContent!.trim()).toBe('Cerrar');

      await tras(harness, () => cerrar.click());
      await asentar(harness);
      expect(panel()).toBeNull();
      expect(document.activeElement).toBe(fila(el, 2));
    });

    it('un clic fuera cierra el panel', async () => {
      const { harness, el } = await conTabla();
      await tras(harness, () => fila(el, 1).click());
      await tras(harness, () => document.querySelector<HTMLElement>('.cdk-overlay-backdrop')!.click());
      expect(url()).toBe('/anotaciones');
      expect(panel()).toBeNull();
    });

    it('abierto desde la URL, al cerrar el foco va al título', async () => {
      const { harness, el } = await conTabla('/anotaciones?anotacion=1');
      http.expectOne(urlDetalle(1)).flush(anotacion(1));
      await asentar(harness);
      await tras(harness, escape);
      await asentar(harness);
      expect(document.activeElement).toBe(el.querySelector('h1'));
    });

    it('Atrás del navegador cierra el panel', async () => {
      const { harness, el } = await conTabla();
      await tras(harness, () => fila(el, 1).click());
      expect(panel()).not.toBeNull();
      // En la aplicación lo activa el arranque; en la prueba hay que pedirlo para que el router escuche Atrás.
      TestBed.inject(Router).setUpLocationChangeListener();

      await tras(harness, () => TestBed.inject(Location).back());
      expect(url()).toBe('/anotaciones');
      expect(panel()).toBeNull();
    });

    it('"Ver solo a este estudiante" en el panel fija el filtro y cierra el panel', async () => {
      const { harness, el } = await conTabla();
      await tras(harness, () => fila(el, 1).click());

      await tras(harness, () => panel()!.querySelector<HTMLButtonElement>('button.ver-estudiante')!.click());
      expect(url()).toBe('/anotaciones?estudiante=30');
      expect(panel()).toBeNull();
      expect(peticion().request.params.get('estudianteId')).toBe('30');
    });
  });

  describe('móvil', () => {
    beforeEach(() => esEscritorio.set(false));

    it('muestra una lista de tarjetas en vez de la tabla, en el orden del backend', async () => {
      const { harness, el } = await abrir();
      await responder(harness, pagina([anotacion(2, { gravedad: 'GRAVE' }), anotacion(1, { categoria: 'POSITIVA', gravedad: null })]));

      expect(el.querySelector('table')).toBeNull();
      const tarjetas = el.querySelectorAll<HTMLElement>('ul[role="list"] > li.tarjeta');
      expect(Array.from(tarjetas, (t) => t.dataset['anotacion'])).toEqual(['2', '1']);
      expect(tarjetas[0].querySelector('.estudiante')!.textContent).toContain('Sofía Rojas');
      expect(tarjetas[0].querySelector('.autor')!.textContent).toContain('Registrada por');
      expect(tarjetas[0].querySelector('.gravedad .icono-alerta')).not.toBeNull();
      expect(tarjetas[1].querySelector('.categoria')!.textContent!.trim()).toBe('Positiva');
      // Sin gravedad, la tarjeta no muestra el "—" de la tabla.
      expect(tarjetas[1].querySelector('.gravedad')).toBeNull();
    });

    it('la tarjeta abre el panel con Enter y la acción mide 44 px', async () => {
      const { harness, el } = await abrir();
      await responder(harness, pagina([anotacion(1)]));
      const tarjeta = el.querySelector<HTMLElement>('li.tarjeta')!;
      expect(tarjeta.tabIndex).toBe(0);
      expect(tarjeta.querySelector('button.ver-estudiante')!.classList).toContain('min-h-11');

      await tras(harness, () => tarjeta.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
      expect(TestBed.inject(Router).url).toBe('/anotaciones?anotacion=1');
    });
  });

  describe('densidad', () => {
    afterEach(() => TestBed.inject(AuthService).cerrarSesion());

    function iniciar(rol: string): void {
      const base64Url = (texto: string) =>
        btoa(texto).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      const payload = { sub: '12', usuario: 'ana', exp: Math.floor(Date.now() / 1000) + 3600, roles: [{ personaRolId: 3, rol }] };
      localStorage.setItem('sige:sesion:v1', `${base64Url('{"alg":"HS256"}')}.${base64Url(JSON.stringify(payload))}.firma`);
      TestBed.inject(AuthService).restaurar();
    }

    it('Directivo ve la tabla compacta', async () => {
      iniciar('DIRECTIVO');
      const { harness, el } = await abrir();
      await responder(harness, pagina([anotacion(1)]));
      expect(el.querySelector('table')!.classList).toContain('compacta');
    });

    it('Inspector ve la tabla intermedia', async () => {
      iniciar('INSPECTOR');
      const { harness, el } = await abrir();
      await responder(harness, pagina([anotacion(1)]));
      expect(el.querySelector('table')!.classList).not.toContain('compacta');
    });
  });

  describe('registrar, modificar y anular según rol', () => {
    afterEach(() => {
      TestBed.inject(AuthService).cerrarSesion();
      document.querySelectorAll('.cdk-overlay-container').forEach((c) => (c.innerHTML = ''));
    });

    function iniciar(rol: string, personaRolId = 3): void {
      const base64Url = (texto: string) =>
        btoa(texto).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      const payload = { sub: '12', usuario: 'ana', exp: Math.floor(Date.now() / 1000) + 3600, roles: [{ personaRolId, rol }] };
      localStorage.setItem('sige:sesion:v1', `${base64Url('{"alg":"HS256"}')}.${base64Url(JSON.stringify(payload))}.firma`);
      TestBed.inject(AuthService).restaurar();
    }

    const panel = () => document.querySelector<HTMLElement>('.cdk-overlay-container [role="dialog"]')!;

    /** Abre la bandeja en la página 2 con el panel de la anotación 1 abierto desde su fila. */
    async function conPanel() {
      const { harness, el } = await abrir('/anotaciones?pagina=2');
      await responder(harness, { ...pagina([anotacion(1)], 30), pagina: 1 });
      await tras(harness, () => el.querySelector<HTMLElement>('tr[data-anotacion="1"]')!.click());
      harness.detectChanges();
      return { harness, el };
    }

    it('INSPECTOR ve "Registrar anotación", que lleva al historial por estudiante', async () => {
      iniciar('INSPECTOR');
      const { harness, el } = await abrir();
      await responder(harness, pagina([]));
      const enlace = el.querySelector<HTMLAnchorElement>('a.registrar')!;
      expect(enlace.textContent!.trim()).toBe('Registrar anotación');
      expect(enlace.getAttribute('href')).toBe('/anotaciones/estudiantes');
    });

    it('DIRECTIVO no ve "Registrar anotación" ni las acciones del panel', async () => {
      iniciar('DIRECTIVO', 4);
      const { el } = await conPanel();
      expect(el.querySelector('a.registrar')).toBeNull();
      expect(panel().querySelector('.modificar')).toBeNull();
      expect(panel().querySelector('.anular')).toBeNull();
    });

    it('INSPECTOR ve las acciones del panel', async () => {
      iniciar('INSPECTOR');
      await conPanel();
      expect(panel().querySelector('.modificar')!.textContent!.trim()).toBe('Modificar descripción');
      expect(panel().querySelector('.acciones .anular')!.textContent!.trim()).toBe('Anular');
    });

    it('tras anular, la bandeja vuelve a pedir la misma página', async () => {
      iniciar('INSPECTOR');
      const { harness } = await conPanel();

      panel().querySelector<HTMLButtonElement>('.acciones .anular')!.click();
      await new Promise((r) => setTimeout(r));
      harness.detectChanges();
      const dialogo = document.querySelectorAll<HTMLElement>('.cdk-overlay-container [role="dialog"]')[1];
      const area = dialogo.querySelector('textarea')!;
      area.value = 'Registrada por error';
      area.dispatchEvent(new Event('input'));
      harness.detectChanges();
      dialogo.querySelector<HTMLButtonElement>('button.anular')!.click();
      harness.detectChanges();

      http
        .expectOne((r) => r.url === '/api/anotaciones/anotaciones/1/anular' && r.method === 'PATCH')
        .flush(null, { status: 204, statusText: 'No Content' });
      await new Promise((r) => setTimeout(r));
      harness.detectChanges();

      const recarga = peticion();
      expect(recarga.request.params.get('page')).toBe('1');
      recarga.flush({ ...pagina([anotacion(1, { estado: 'ANULADA' })], 30), pagina: 1 });
      http.expectOne('/api/anotaciones/anotaciones/1').flush(anotacion(1, { estado: 'ANULADA' }));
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

    it('"Ver solo a este estudiante" fija el estudiante en la URL y pide con estudianteId', async () => {
      const { harness, el } = await abrir();
      await responder(harness, pagina([anotacion(1, { estudianteId: 30 })]));

      const boton = el.querySelector<HTMLButtonElement>('tbody button.ver-estudiante')!;
      expect(boton.textContent!.trim()).toBe('Ver solo a este estudiante');
      expect(boton.getAttribute('aria-describedby')).toBe('estudiante-1');
      await tras(harness, () => boton.click());

      expect(TestBed.inject(Router).url).toBe('/anotaciones?estudiante=30');
      expect(peticion().request.params.get('estudianteId')).toBe('30');
    });

    it('con ese estudiante ya filtrado, la fila no ofrece la acción', async () => {
      const { harness, el } = await abrir('/anotaciones?estudiante=30');
      await responder(harness, pagina([anotacion(1, { estudianteId: 30 })]));
      expect(el.querySelector('tbody button.ver-estudiante')).toBeNull();
    });

    it('nunca usa el rojo de marca', async () => {
      const { harness, el } = await abrir();
      await responder(harness, pagina([anotacion(1, { gravedad: 'GRAVISIMA' })]));
      expect(el.innerHTML).not.toContain('rojo-marca');
    });
  });
});
