import { Rol } from '../auth/auth.models';
import { INICIO_POR_ROL } from '../auth/navegacion/rutas';

/** `icono` es el nombre del archivo en `public/iconos-ui/`, sin extensión. */
export interface ItemMenu { etiqueta: string; ruta: string; icono: string; }

/** Cada spec de funcionalidad agrega aquí su ítem, en el rol que corresponda. */
export const MENU_POR_ROL: Record<Rol, ItemMenu[]> = {
  DIRECTIVO: [
    { etiqueta: 'Inicio', ruta: INICIO_POR_ROL.DIRECTIVO, icono: 'house' },
    { etiqueta: 'Anotaciones', ruta: '/anotaciones', icono: 'sige-anotacion' },
  ],
  ADMINISTRATIVO: [{ etiqueta: 'Inicio', ruta: INICIO_POR_ROL.ADMINISTRATIVO, icono: 'house' }],
  DOCENTE: [
    { etiqueta: 'Inicio', ruta: INICIO_POR_ROL.DOCENTE, icono: 'house' },
    { etiqueta: 'Anotaciones', ruta: '/anotaciones/estudiantes', icono: 'sige-anotacion' },
    { etiqueta: 'Evaluaciones', ruta: '/evaluaciones', icono: 'clipboard-list' },
  ],
  INSPECTOR: [
    { etiqueta: 'Inicio', ruta: INICIO_POR_ROL.INSPECTOR, icono: 'house' },
    { etiqueta: 'Anotaciones', ruta: '/anotaciones', icono: 'sige-anotacion' },
  ],
  APODERADO: [{ etiqueta: 'Inicio', ruta: INICIO_POR_ROL.APODERADO, icono: 'house' }],
  ESTUDIANTE: [{ etiqueta: 'Inicio', ruta: INICIO_POR_ROL.ESTUDIANTE, icono: 'house' }],
};

/** Hasta `maximo` destinos caben en la barra; si hay más, se muestran `maximo - 1` y el resto va a "Más". */
export function partirMenuMovil(items: ItemMenu[], maximo = 5): { visibles: ItemMenu[]; enMas: ItemMenu[] } {
  if (items.length <= maximo) return { visibles: [...items], enMas: [] };
  return { visibles: items.slice(0, maximo - 1), enMas: items.slice(maximo - 1) };
}
