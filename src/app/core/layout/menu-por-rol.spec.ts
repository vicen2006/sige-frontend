import { Rol } from '../auth/auth.models';
import { INICIO_POR_ROL } from '../auth/navegacion/rutas';
import { ItemMenu, MENU_POR_ROL, partirMenuMovil } from './menu-por-rol';

function items(cantidad: number): ItemMenu[] {
  return Array.from({ length: cantidad }, (_, i) => ({ etiqueta: `Ítem ${i}`, ruta: `/x/${i}`, icono: 'house' }));
}

describe('MENU_POR_ROL', () => {
  it('cada rol tiene su ítem Inicio apuntando a INICIO_POR_ROL', () => {
    const roles: Rol[] = ['ESTUDIANTE', 'APODERADO', 'DOCENTE', 'INSPECTOR', 'ADMINISTRATIVO', 'DIRECTIVO'];
    for (const rol of roles) {
      expect(MENU_POR_ROL[rol]).toContainEqual({ etiqueta: 'Inicio', ruta: INICIO_POR_ROL[rol], icono: 'house' });
    }
    expect(Object.keys(MENU_POR_ROL)).toHaveLength(6);
  });

  it('solo INSPECTOR y DIRECTIVO tienen "Anotaciones"', () => {
    const anotaciones: ItemMenu = { etiqueta: 'Anotaciones', ruta: '/anotaciones', icono: 'sige-anotacion' };
    expect(MENU_POR_ROL.INSPECTOR).toContainEqual(anotaciones);
    expect(MENU_POR_ROL.DIRECTIVO).toContainEqual(anotaciones);
    const otros: Rol[] = ['ESTUDIANTE', 'APODERADO', 'DOCENTE', 'ADMINISTRATIVO'];
    for (const rol of otros) {
      expect(MENU_POR_ROL[rol].some((item) => item.ruta === '/anotaciones')).toBe(false);
    }
  });

  it('DOCENTE tiene "Anotaciones" hacia el historial por estudiante', () => {
    expect(MENU_POR_ROL.DOCENTE).toContainEqual({
      etiqueta: 'Anotaciones',
      ruta: '/anotaciones/estudiantes',
      icono: 'sige-anotacion',
    });
  });

  it('solo DOCENTE tiene "Evaluaciones"', () => {
    expect(MENU_POR_ROL.DOCENTE).toContainEqual({ etiqueta: 'Evaluaciones', ruta: '/evaluaciones', icono: 'clipboard-list' });
    const otros: Rol[] = ['ESTUDIANTE', 'APODERADO', 'INSPECTOR', 'ADMINISTRATIVO', 'DIRECTIVO'];
    for (const rol of otros) {
      expect(MENU_POR_ROL[rol].some((item) => item.ruta === '/evaluaciones')).toBe(false);
    }
  });
});

describe('partirMenuMovil', () => {
  it('con 3 ítems todos son visibles y no hay "Más"', () => {
    const lista = items(3);
    expect(partirMenuMovil(lista)).toEqual({ visibles: lista, enMas: [] });
  });

  it('con exactamente 5 ítems no se parte', () => {
    const lista = items(5);
    expect(partirMenuMovil(lista)).toEqual({ visibles: lista, enMas: [] });
  });

  it('con 7 ítems deja 4 visibles y 3 en "Más", en orden', () => {
    const lista = items(7);
    const { visibles, enMas } = partirMenuMovil(lista);
    expect(visibles).toEqual(lista.slice(0, 4));
    expect(enMas).toEqual(lista.slice(4));
  });

  it('no modifica la lista recibida', () => {
    const lista = items(7);
    const copia = structuredClone(lista);
    partirMenuMovil(lista);
    expect(lista).toEqual(copia);
  });
});
