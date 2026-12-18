import { ParamMap, Params } from '@angular/router';
import {
  CategoriaAnotacion,
  EstadoAnotacion,
  FiltrosAnotaciones,
  GravedadAnotacion,
} from '../../core/anotaciones/anotaciones.models';

/**
 * Vista de la bandeja guardada en la URL (query params):
 *
 *   estado      ausente (= VIGENTE), ANULADA, TODAS
 *   categoria   POSITIVA, NEGATIVA, ACADEMICA
 *   gravedad    LEVE, GRAVE, GRAVISIMA (fija categoria=NEGATIVA)
 *   estudiante  entero mayor que 0
 *   desde/hasta AAAA-MM-DD
 *   pagina      desde 1, por defecto 1
 *   tamano      20, 50 o 100, por defecto 20
 *   anotacion   id de la anotación abierta en el panel
 *
 * Los valores por defecto no se escriben en la URL: sin parámetros es la vista por defecto.
 */

export const TAMANOS_PAGINA = [20, 50, 100] as const;
export const TAMANO_POR_DEFECTO = 20;

export const FILTROS_POR_DEFECTO: FiltrosAnotaciones = {
  estado: 'VIGENTE',
  categoria: null,
  gravedad: null,
  estudianteId: null,
  desde: null,
  hasta: null,
};

export interface VistaAnotaciones {
  filtros: FiltrosAnotaciones;
  pagina: number; // 1-based
  tamano: number;
  anotacionId: number | null;
  /** La URL traía valores inválidos o fuera de su forma canónica: hay que reescribirla con `replaceUrl`. */
  corregir: boolean;
}

const PARAMS_DE_LA_VISTA = ['estado', 'categoria', 'gravedad', 'estudiante', 'desde', 'hasta', 'pagina', 'tamano', 'anotacion'];

const ESTADOS_URL: readonly (EstadoAnotacion | 'TODAS')[] = ['ANULADA', 'TODAS'];
const CATEGORIAS: readonly CategoriaAnotacion[] = ['POSITIVA', 'NEGATIVA', 'ACADEMICA'];
const GRAVEDADES: readonly GravedadAnotacion[] = ['LEVE', 'GRAVE', 'GRAVISIMA'];

export function leerFiltros(params: ParamMap): VistaAnotaciones {
  const gravedad = deLista(params.get('gravedad'), GRAVEDADES);
  // Una gravedad solo existe en NEGATIVA: nunca se arma una combinación imposible.
  const categoria = gravedad !== null ? 'NEGATIVA' : deLista(params.get('categoria'), CATEGORIAS);
  const tamano = Number(params.get('tamano'));

  const vista: Omit<VistaAnotaciones, 'corregir'> = {
    filtros: {
      estado: deLista(params.get('estado'), ESTADOS_URL) ?? 'VIGENTE',
      categoria,
      gravedad,
      estudianteId: enteroPositivo(params.get('estudiante')),
      desde: fechaValida(params.get('desde')),
      hasta: fechaValida(params.get('hasta')),
    },
    pagina: enteroPositivo(params.get('pagina')) ?? 1,
    tamano: esTamanoValido(tamano) ? tamano : TAMANO_POR_DEFECTO,
    anotacionId: enteroPositivo(params.get('anotacion')),
  };

  const canonica: Params = { ...aQueryParams(vista.filtros, vista.pagina, vista.tamano) };
  if (vista.anotacionId !== null) canonica['anotacion'] = String(vista.anotacionId);
  const corregir = PARAMS_DE_LA_VISTA.some((clave) => params.get(clave) !== (canonica[clave] ?? null));

  return { ...vista, corregir };
}

/** Query params de una vista; omite los valores por defecto. No incluye `anotacion` (es del panel). */
export function aQueryParams(filtros: FiltrosAnotaciones, pagina: number, tamano: number): Params {
  const params: Params = {};
  if (filtros.estado !== 'VIGENTE') params['estado'] = filtros.estado;
  if (filtros.categoria !== null) params['categoria'] = filtros.categoria;
  if (filtros.gravedad !== null) params['gravedad'] = filtros.gravedad;
  if (filtros.estudianteId !== null) params['estudiante'] = String(filtros.estudianteId);
  if (filtros.desde !== null) params['desde'] = filtros.desde;
  if (filtros.hasta !== null) params['hasta'] = filtros.hasta;
  if (pagina !== 1) params['pagina'] = String(pagina);
  if (tamano !== TAMANO_POR_DEFECTO) params['tamano'] = String(tamano);
  return params;
}

/** `desde` posterior a `hasta`: no se consulta y se avisa bajo el campo. */
export function rangoDeFechasInvalido(filtros: FiltrosAnotaciones): boolean {
  return filtros.desde !== null && filtros.hasta !== null && filtros.desde > filtros.hasta;
}

/** Hay algún filtro distinto de la vista por defecto (decide qué vacío se muestra). */
export function hayFiltros(filtros: FiltrosAnotaciones): boolean {
  return (Object.keys(FILTROS_POR_DEFECTO) as (keyof FiltrosAnotaciones)[]).some(
    (clave) => filtros[clave] !== FILTROS_POR_DEFECTO[clave],
  );
}

function esTamanoValido(tamano: number): boolean {
  return (TAMANOS_PAGINA as readonly number[]).includes(tamano);
}

function deLista<T extends string>(valor: string | null, permitidos: readonly T[]): T | null {
  return permitidos.find((permitido) => permitido === valor) ?? null;
}

function enteroPositivo(valor: string | null): number | null {
  if (valor === null || !/^\d+$/.test(valor)) return null;
  const numero = Number(valor);
  return Number.isSafeInteger(numero) && numero > 0 ? numero : null;
}

/** AAAA-MM-DD de un día que existe (descarta 2026-02-30). */
function fechaValida(valor: string | null): string | null {
  if (valor === null || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return null;
  const [anio, mes, dia] = valor.split('-').map(Number);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  const existe = fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
  return existe ? valor : null;
}
