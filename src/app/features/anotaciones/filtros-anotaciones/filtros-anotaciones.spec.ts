import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { FiltrosAnotaciones } from '../../../core/anotaciones/anotaciones.models';
import { PersonasService } from '../../../core/personas/personas.service';
import { FILTROS_POR_DEFECTO } from '../filtros-url';
import { BarraFiltros } from './filtros-anotaciones';

describe('BarraFiltros', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: PersonasService,
          useValue: {
            porEstudianteId: () =>
              of({ personaId: 12, nombres: 'Sofía', apellidos: 'Rojas', nombreCompleto: 'Sofía Rojas', nombreLista: 'Rojas, Sofía' }),
          },
        },
      ],
    });
  });

  function crear(filtros: Partial<FiltrosAnotaciones> = {}) {
    const fixture: ComponentFixture<BarraFiltros> = TestBed.createComponent(BarraFiltros);
    fixture.componentRef.setInput('filtros', { ...FILTROS_POR_DEFECTO, ...filtros });
    const emitidos: FiltrosAnotaciones[] = [];
    let limpiezas = 0;
    fixture.componentInstance.cambiar.subscribe((f) => emitidos.push(f));
    fixture.componentInstance.limpiar.subscribe(() => limpiezas++);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const select = (clase: string) => el.querySelector<HTMLSelectElement>(`select.${clase}`)!;
    const fecha = (clase: string) => el.querySelector<HTMLInputElement>(`input.${clase}`)!;
    return {
      fixture,
      el,
      emitidos,
      limpiezas: () => limpiezas,
      select,
      fecha,
      /** Elige la opción por su texto visible, como lo haría una persona. */
      elegir(clase: string, texto: string): void {
        const campo = select(clase);
        campo.selectedIndex = [...campo.options].findIndex((o) => o.textContent!.trim() === texto);
        campo.dispatchEvent(new Event('change'));
      },
      escribirFecha(clase: string, valor: string): void {
        const campo = fecha(clase);
        campo.value = valor;
        campo.dispatchEvent(new Event('input'));
      },
      textoElegido: (clase: string) => {
        const campo = select(clase);
        return campo.options[campo.selectedIndex].textContent!.trim();
      },
    };
  }

  it('cada campo tiene su etiqueta', () => {
    const { el } = crear();
    for (const control of el.querySelectorAll('select, input')) {
      expect(el.querySelector(`label[for="${control.id}"]`)).not.toBeNull();
    }
    const etiquetas = Array.from(el.querySelectorAll('label'), (l) => l.textContent!.trim());
    expect(etiquetas).toEqual(['Estado', 'Categoría', 'Gravedad', 'Desde', 'Hasta']);
  });

  it('refleja los filtros recibidos', () => {
    const { textoElegido, fecha } = crear({ estado: 'TODAS', categoria: 'NEGATIVA', gravedad: 'GRAVE', desde: '2026-03-01' });
    expect(textoElegido('estado')).toBe('Todas');
    expect(textoElegido('categoria')).toBe('Negativa');
    expect(textoElegido('gravedad')).toBe('Grave');
    expect(fecha('desde').value).toBe('2026-03-01');
    expect(fecha('hasta').value).toBe('');
  });

  it('cambiar el estado emite los filtros con el nuevo estado', () => {
    const { elegir, emitidos } = crear({ categoria: 'POSITIVA' });
    elegir('estado', 'Anuladas');
    expect(emitidos).toEqual([{ ...FILTROS_POR_DEFECTO, categoria: 'POSITIVA', estado: 'ANULADA' }]);
  });

  describe('categoría y gravedad', () => {
    it('elegir una gravedad fija la categoría en NEGATIVA', () => {
      const { elegir, emitidos } = crear();
      elegir('gravedad', 'Gravísima');
      expect(emitidos).toEqual([{ ...FILTROS_POR_DEFECTO, categoria: 'NEGATIVA', gravedad: 'GRAVISIMA' }]);
    });

    it('elegir Positiva o Académica limpia la gravedad', () => {
      const { elegir, emitidos } = crear({ categoria: 'NEGATIVA', gravedad: 'LEVE' });
      elegir('categoria', 'Positiva');
      elegir('categoria', 'Académica');
      expect(emitidos.map((f) => [f.categoria, f.gravedad])).toEqual([
        ['POSITIVA', null],
        ['ACADEMICA', null],
      ]);
    });

    it('volver a "Todas" las categorías también limpia la gravedad', () => {
      const { elegir, emitidos } = crear({ categoria: 'NEGATIVA', gravedad: 'GRAVE' });
      elegir('categoria', 'Todas');
      expect(emitidos).toEqual([{ ...FILTROS_POR_DEFECTO }]);
    });

    it('con Negativa la gravedad se conserva', () => {
      const { elegir, emitidos } = crear({ categoria: 'ACADEMICA' });
      elegir('categoria', 'Negativa');
      expect(emitidos).toEqual([{ ...FILTROS_POR_DEFECTO, categoria: 'NEGATIVA' }]);
    });

    it.each(['POSITIVA', 'ACADEMICA'] as const)('con %s la gravedad está deshabilitada y explica por qué', (categoria) => {
      const { el, select } = crear({ categoria });
      expect(select('gravedad').disabled).toBe(true);
      const nota = el.querySelector('.nota-gravedad')!;
      expect(nota.textContent!.trim()).toBe('Solo aplica a anotaciones negativas');
      expect(select('gravedad').getAttribute('aria-describedby')).toBe(nota.id);
    });

    it('con Negativa o sin categoría la gravedad está habilitada y sin nota', () => {
      const { el, select, fixture } = crear({ categoria: 'NEGATIVA' });
      expect(select('gravedad').disabled).toBe(false);
      fixture.componentRef.setInput('filtros', { ...FILTROS_POR_DEFECTO });
      fixture.detectChanges();
      expect(select('gravedad').disabled).toBe(false);
      expect(el.querySelector('.nota-gravedad')).toBeNull();
    });

    it('al cambiar la URL a Positiva se deshabilita sin emitir', () => {
      const { fixture, select, emitidos } = crear();
      fixture.componentRef.setInput('filtros', { ...FILTROS_POR_DEFECTO, categoria: 'POSITIVA' });
      fixture.detectChanges();
      expect(select('gravedad').disabled).toBe(true);
      expect(emitidos).toEqual([]);
    });
  });

  describe('fechas', () => {
    it('una fecha completa se aplica al escribirla', () => {
      const { escribirFecha, emitidos } = crear();
      escribirFecha('desde', '2026-03-01');
      escribirFecha('hasta', '2026-06-30');
      expect(emitidos.map((f) => [f.desde, f.hasta])).toEqual([
        ['2026-03-01', null],
        [null, '2026-06-30'],
      ]);
    });

    it('mientras se escribe el año (0002, 0020, 0202) no se aplica', () => {
      const { escribirFecha, emitidos } = crear();
      for (const valor of ['0002-03-01', '0020-03-01', '0202-03-01']) escribirFecha('desde', valor);
      expect(emitidos).toEqual([]);
      escribirFecha('desde', '2026-03-01');
      expect(emitidos).toHaveLength(1);
    });

    it('borrar la fecha quita el filtro', () => {
      const { escribirFecha, emitidos } = crear({ desde: '2026-03-01' });
      escribirFecha('desde', '');
      expect(emitidos).toEqual([{ ...FILTROS_POR_DEFECTO }]);
    });

    it('con desde posterior a hasta muestra el mensaje bajo el campo', () => {
      const { el, fecha } = crear({ desde: '2026-06-02', hasta: '2026-06-01' });
      const mensaje = el.querySelector('.error-rango')!;
      expect(mensaje.textContent!.trim()).toBe('La fecha inicial debe ser anterior a la final');
      expect(mensaje.getAttribute('role')).toBe('alert');
      expect(fecha('hasta').getAttribute('aria-invalid')).toBe('true');
      expect(fecha('hasta').getAttribute('aria-describedby')).toBe(mensaje.id);
    });

    it('con un rango válido no hay mensaje', () => {
      const { el, fecha } = crear({ desde: '2026-06-01', hasta: '2026-06-02' });
      expect(el.querySelector('.error-rango')).toBeNull();
      expect(fecha('hasta').getAttribute('aria-invalid')).toBe('false');
    });
  });

  describe('estudiante', () => {
    it('sin estudiante no hay filtro de estudiante', () => {
      expect(crear().el.querySelector('.filtro-estudiante')).toBeNull();
    });

    it('muestra el estudiante con su nombre y se puede quitar', async () => {
      const { el, fixture, emitidos } = crear({ estudianteId: 30 });
      await fixture.whenStable();
      fixture.detectChanges();
      const filtro = el.querySelector('.filtro-estudiante')!;
      expect(filtro.querySelector('app-persona-nombre')!.textContent).toContain('Sofía Rojas');

      const quitar = filtro.querySelector<HTMLButtonElement>('button.quitar-estudiante')!;
      expect(quitar.getAttribute('aria-label')).toBe('Quitar filtro de estudiante');
      quitar.click();
      expect(emitidos).toEqual([{ ...FILTROS_POR_DEFECTO }]);
    });
  });

  describe('limpiar filtros', () => {
    it('no aparece en la vista por defecto', () => {
      expect(crear().el.querySelector('button.limpiar')).toBeNull();
    });

    it('con filtros aparece y avisa limpiar', () => {
      const { el, limpiezas } = crear({ estado: 'TODAS' });
      el.querySelector<HTMLButtonElement>('button.limpiar')!.click();
      expect(limpiezas()).toBe(1);
    });
  });
});
