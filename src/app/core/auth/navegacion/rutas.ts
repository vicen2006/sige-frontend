import { Rol } from '../auth.models';

export const INICIO_POR_ROL: Record<Rol, string> = {
  DIRECTIVO: '/directivo',
  ADMINISTRATIVO: '/administrativo',
  DOCENTE: '/docente',
  INSPECTOR: '/inspector',
  APODERADO: '/apoderado',
  ESTUDIANTE: '/estudiante',
};

const RUTAS_SIN_RETORNO = ['/login', '/elegir-rol'];
const CARACTERES_DE_CONTROL = /[\u0000-\u001f\u007f]/;

/** Devuelve el retorno si es una ruta interna segura; si no, null. */
export function rutaRetornoSegura(retorno: string | null | undefined): string | null {
  if (!retorno || retorno === '/') return null;
  if (!retorno.startsWith('/') || retorno.startsWith('//') || retorno.startsWith('/\\')) return null;
  if (CARACTERES_DE_CONTROL.test(retorno)) return null;

  const ruta = retorno.split(/[?#]/)[0].replace(/\/+$/, '');
  if (RUTAS_SIN_RETORNO.includes(ruta)) return null;

  return retorno;
}
