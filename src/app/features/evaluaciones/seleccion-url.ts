import { ParamMap, Params } from '@angular/router';

/**
 * Selección guardada en la URL (query params) de `/evaluaciones` y `/evaluaciones/nueva`:
 *
 *   asignacion  id de una asignación ofrecida al docente
 *   subperiodo  id de un subperiodo del año de esa asignación
 *
 * Aquí solo se revisa la forma (enteros mayores que 0). Que la asignación se ofrezca y que el subperiodo
 * sea de su año lo decide la página cuando tiene los datos. El año no va en la URL: sale del curso.
 */
export interface SeleccionUrl {
  asignacionId: number | null;
  subperiodoId: number | null;
  /** La URL traía valores mal formados: hay que reescribirla con `replaceUrl`. */
  corregir: boolean;
}

const PARAMS = ['asignacion', 'subperiodo'];

export function leerSeleccion(params: ParamMap): SeleccionUrl {
  const asignacionId = enteroPositivo(params.get('asignacion'));
  const subperiodoId = enteroPositivo(params.get('subperiodo'));

  const canonica = aQueryParams(asignacionId, subperiodoId);
  const corregir = PARAMS.some((clave) => params.get(clave) !== (canonica[clave] ?? null));
  return { asignacionId, subperiodoId, corregir };
}

/** Omite lo nulo. */
export function aQueryParams(asignacionId: number | null, subperiodoId: number | null): Params {
  const params: Params = {};
  if (asignacionId !== null) params['asignacion'] = String(asignacionId);
  if (subperiodoId !== null) params['subperiodo'] = String(subperiodoId);
  return params;
}

/** `"21"` → 21; `"abc"`, `"0"` o `"2.5"` → `null`. También sirve para ids en la ruta. */
export function enteroPositivo(valor: string | null): number | null {
  if (valor === null || !/^\d+$/.test(valor)) return null;
  const numero = Number(valor);
  return Number.isSafeInteger(numero) && numero > 0 ? numero : null;
}
