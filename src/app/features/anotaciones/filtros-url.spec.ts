import { convertToParamMap, Params } from '@angular/router';
import {
  aQueryParams,
  FILTROS_POR_DEFECTO,
  hayFiltros,
  leerFiltros,
  rangoDeFechasInvalido,
} from './filtros-url';

const leer = (params: Params) => leerFiltros(convertToParamMap(params));

describe('filtros-url', () => {
  describe('leerFiltros', () => {
    it('sin parámetros da la vista por defecto: vigentes, página 1, tamaño 20', () => {
      const vista = leer({});
      expect(vista.filtros).toEqual(FILTROS_POR_DEFECTO);
      expect(vista.filtros.estado).toBe('VIGENTE');
      expect(vista.pagina).toBe(1);
      expect(vista.tamano).toBe(20);
      expect(vista.anotacionId).toBeNull();
      expect(vista.corregir).toBe(false);
    });

    it('lee una vista completa y válida sin pedir corrección', () => {
      const vista = leer({
        estado: 'ANULADA',
        categoria: 'NEGATIVA',
        gravedad: 'GRAVE',
        estudiante: '30',
        desde: '2026-03-01',
        hasta: '2026-06-30',
        pagina: '3',
        tamano: '50',
        anotacion: '12',
      });
      expect(vista.filtros).toEqual({
        estado: 'ANULADA',
        categoria: 'NEGATIVA',
        gravedad: 'GRAVE',
        estudianteId: 30,
        desde: '2026-03-01',
        hasta: '2026-06-30',
      });
      expect(vista.pagina).toBe(3);
      expect(vista.tamano).toBe(50);
      expect(vista.anotacionId).toBe(12);
      expect(vista.corregir).toBe(false);
    });

    it('conserva estado=TODAS', () => {
      const vista = leer({ estado: 'TODAS' });
      expect(vista.filtros.estado).toBe('TODAS');
      expect(vista.corregir).toBe(false);
    });

    it.each([
      ['estado', 'BORRADA'],
      ['estado', 'VIGENTE'], // la ausencia ya significa VIGENTE
      ['categoria', 'neutra'],
      ['gravedad', 'MEDIA'],
      ['estudiante', '0'],
      ['estudiante', '-4'],
      ['estudiante', '3.5'],
      ['estudiante', 'abc'],
      ['desde', '2026-02-30'],
      ['hasta', '17-12-2026'],
      ['pagina', '0'],
      ['pagina', 'dos'],
      ['anotacion', 'x'],
    ])('descarta %s=%s y pide corregir la URL', (clave, valor) => {
      const vista = leer({ [clave]: valor });
      expect(vista.filtros).toEqual(FILTROS_POR_DEFECTO);
      expect(vista.pagina).toBe(1);
      expect(vista.anotacionId).toBeNull();
      expect(vista.corregir).toBe(true);
    });

    it.each(['10', '30', 'veinte', '1000'])('un tamaño %s vuelve a 20', (tamano) => {
      const vista = leer({ tamano });
      expect(vista.tamano).toBe(20);
      expect(vista.corregir).toBe(true);
    });

    it('los valores por defecto escritos en la URL se corrigen a su ausencia', () => {
      expect(leer({ pagina: '1' }).corregir).toBe(true);
      expect(leer({ tamano: '20' }).corregir).toBe(true);
    });

    it('un valor inválido no arrastra a los válidos', () => {
      const vista = leer({ categoria: 'POSITIVA', estudiante: 'abc', pagina: '2' });
      expect(vista.filtros.categoria).toBe('POSITIVA');
      expect(vista.filtros.estudianteId).toBeNull();
      expect(vista.pagina).toBe(2);
      expect(vista.corregir).toBe(true);
    });

    it('la gravedad fuerza la categoría NEGATIVA', () => {
      const sinCategoria = leer({ gravedad: 'LEVE' });
      expect(sinCategoria.filtros.categoria).toBe('NEGATIVA');
      expect(sinCategoria.corregir).toBe(true);

      const imposible = leer({ categoria: 'POSITIVA', gravedad: 'GRAVISIMA' });
      expect(imposible.filtros.categoria).toBe('NEGATIVA');
      expect(imposible.filtros.gravedad).toBe('GRAVISIMA');
      expect(imposible.corregir).toBe(true);
    });

    it('ignora parámetros ajenos a la vista', () => {
      expect(leer({ otro: '1' }).corregir).toBe(false);
    });
  });

  describe('aQueryParams', () => {
    it('la vista por defecto no deja parámetros', () => {
      expect(aQueryParams(FILTROS_POR_DEFECTO, 1, 20)).toEqual({});
    });

    it('escribe solo lo distinto del valor por defecto', () => {
      expect(
        aQueryParams({ ...FILTROS_POR_DEFECTO, estado: 'TODAS', estudianteId: 30, desde: '2026-03-01' }, 2, 100),
      ).toEqual({ estado: 'TODAS', estudiante: '30', desde: '2026-03-01', pagina: '2', tamano: '100' });
    });

    it('ida y vuelta conserva la vista', () => {
      const filtros = {
        estado: 'ANULADA' as const,
        categoria: 'NEGATIVA' as const,
        gravedad: 'GRAVE' as const,
        estudianteId: 30,
        desde: '2026-03-01',
        hasta: '2026-06-30',
      };
      const vista = leer(aQueryParams(filtros, 4, 50));
      expect(vista.filtros).toEqual(filtros);
      expect(vista.pagina).toBe(4);
      expect(vista.tamano).toBe(50);
      expect(vista.corregir).toBe(false);
    });
  });

  describe('rangoDeFechasInvalido', () => {
    it('detecta desde posterior a hasta', () => {
      expect(rangoDeFechasInvalido({ ...FILTROS_POR_DEFECTO, desde: '2026-06-02', hasta: '2026-06-01' })).toBe(true);
    });

    it('acepta el mismo día, un rango ordenado o una sola fecha', () => {
      expect(rangoDeFechasInvalido({ ...FILTROS_POR_DEFECTO, desde: '2026-06-01', hasta: '2026-06-01' })).toBe(false);
      expect(rangoDeFechasInvalido({ ...FILTROS_POR_DEFECTO, desde: '2026-03-01', hasta: '2026-06-01' })).toBe(false);
      expect(rangoDeFechasInvalido({ ...FILTROS_POR_DEFECTO, desde: '2026-06-01' })).toBe(false);
    });

    it('un rango invertido en la URL se lee igual (se avisa, no se descarta)', () => {
      const vista = leer({ desde: '2026-06-02', hasta: '2026-06-01' });
      expect(vista.filtros.desde).toBe('2026-06-02');
      expect(vista.filtros.hasta).toBe('2026-06-01');
      expect(rangoDeFechasInvalido(vista.filtros)).toBe(true);
    });
  });

  describe('hayFiltros', () => {
    it('es falso solo en la vista por defecto', () => {
      expect(hayFiltros(FILTROS_POR_DEFECTO)).toBe(false);
      expect(hayFiltros({ ...FILTROS_POR_DEFECTO, estado: 'TODAS' })).toBe(true);
      expect(hayFiltros({ ...FILTROS_POR_DEFECTO, estudianteId: 30 })).toBe(true);
    });
  });
});
