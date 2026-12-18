import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Paginacion } from './paginacion';

interface Entradas {
  pagina: number;
  tamano?: number;
  totalElementos?: number;
  totalPaginas?: number;
}

function crear({ pagina, tamano = 20, totalElementos = 135, totalPaginas = 7 }: Entradas) {
  const fixture: ComponentFixture<Paginacion> = TestBed.createComponent(Paginacion);
  fixture.componentRef.setInput('pagina', pagina);
  fixture.componentRef.setInput('tamano', tamano);
  fixture.componentRef.setInput('totalElementos', totalElementos);
  fixture.componentRef.setInput('totalPaginas', totalPaginas);
  fixture.componentRef.setInput('elementos', 'anotaciones');
  const paginas: number[] = [];
  const tamanos: number[] = [];
  fixture.componentInstance.cambiarPagina.subscribe((p) => paginas.push(p));
  fixture.componentInstance.cambiarTamano.subscribe((t) => tamanos.push(t));
  fixture.detectChanges();

  const el = fixture.nativeElement as HTMLElement;
  return {
    el,
    paginas,
    tamanos,
    rango: () => el.querySelector('.rango')!.textContent!.replace(/\s+/g, ' ').trim(),
    anterior: () => el.querySelector<HTMLButtonElement>('button.anterior')!,
    siguiente: () => el.querySelector<HTMLButtonElement>('button.siguiente')!,
    selector: () => el.querySelector<HTMLSelectElement>('select')!,
  };
}

describe('Paginacion', () => {
  it('primera página: "Mostrando 1–20 de 135 anotaciones"', () => {
    expect(crear({ pagina: 1 }).rango()).toBe('Mostrando 1–20 de 135 anotaciones');
  });

  it('página intermedia: "Mostrando 21–40 de 135 anotaciones"', () => {
    expect(crear({ pagina: 2 }).rango()).toBe('Mostrando 21–40 de 135 anotaciones');
  });

  it('última página: "Mostrando 121–135 de 135 anotaciones"', () => {
    expect(crear({ pagina: 7 }).rango()).toBe('Mostrando 121–135 de 135 anotaciones');
  });

  it('muestra "Página 2 de 7"', () => {
    expect(crear({ pagina: 2 }).el.querySelector('.pagina')!.textContent!.trim()).toBe('Página 2 de 7');
  });

  it('Anterior está deshabilitado en la primera y no emite', () => {
    const { anterior, siguiente, paginas } = crear({ pagina: 1 });
    expect(anterior().getAttribute('aria-disabled')).toBe('true');
    expect(siguiente().getAttribute('aria-disabled')).toBe('false');
    anterior().click();
    expect(paginas).toEqual([]);
  });

  it('Siguiente está deshabilitado en la última y no emite', () => {
    const { anterior, siguiente, paginas } = crear({ pagina: 7 });
    expect(siguiente().getAttribute('aria-disabled')).toBe('true');
    expect(anterior().getAttribute('aria-disabled')).toBe('false');
    siguiente().click();
    expect(paginas).toEqual([]);
  });

  it('Anterior y Siguiente emiten la página vecina', () => {
    const { anterior, siguiente, paginas } = crear({ pagina: 3 });
    anterior().click();
    siguiente().click();
    expect(paginas).toEqual([2, 4]);
  });

  it('con una sola página ambos botones están deshabilitados', () => {
    const { anterior, siguiente } = crear({ pagina: 1, totalElementos: 5, totalPaginas: 1 });
    expect(anterior().getAttribute('aria-disabled')).toBe('true');
    expect(siguiente().getAttribute('aria-disabled')).toBe('true');
  });

  it('el selector ofrece 20, 50 y 100 con el tamaño actual elegido', () => {
    const { selector } = crear({ pagina: 1, tamano: 50, totalPaginas: 3 });
    expect([...selector().options].map((o) => o.value)).toEqual(['20', '50', '100']);
    expect(selector().value).toBe('50');
  });

  it('cambiar el tamaño emite el nuevo valor', () => {
    const { selector, tamanos } = crear({ pagina: 2 });
    selector().value = '100';
    selector().dispatchEvent(new Event('change'));
    expect(tamanos).toEqual([100]);
  });

  it('el selector tiene etiqueta', () => {
    const { el, selector } = crear({ pagina: 1 });
    const etiqueta = el.querySelector<HTMLLabelElement>(`label[for="${selector().id}"]`);
    expect(etiqueta?.textContent?.trim()).toBe('Por página');
  });

  it('va dentro de un nav con nombre', () => {
    expect(crear({ pagina: 1 }).el.querySelector('nav')!.getAttribute('aria-label')).toBe('Paginación');
  });
});
