import { ParamMap, Params } from '@angular/router';

/**
 * Estudiante elegido guardado en la URL (query params) de `/anotaciones/estudiantes` y `/anotaciones/nueva`:
 *
 *   curso       id de un curso ofrecido al rol activo
 *   estudiante  estudianteId con matrícula ACTIVA en ese curso (sin curso no vale)
 *   anotacion   id de la anotación abierta en el panel (solo en el historial)
 *
 * Aquí solo se revisa la forma (enteros mayores que 0). Que el curso y el estudiante sirvan lo decide
 * `ElegirEstudiante` cuando tiene los datos.
 */
export interface EleccionUrl {
  cursoId: number | null;
  estudianteId: number | null;
  anotacionId: number | null;
  /** La URL traía valores mal formados o sueltos: hay que reescribirla con `replaceUrl`. */
  corregir: boolean;
}

const PARAMS = ['curso', 'estudiante', 'anotacion'];

export function leerEleccion(params: ParamMap): EleccionUrl {
  const cursoId = enteroPositivo(params.get('curso'));
  const estudianteId = cursoId === null ? null : enteroPositivo(params.get('estudiante'));
  const anotacionId = estudianteId === null ? null : enteroPositivo(params.get('anotacion'));

  const canonica = aQueryParams(cursoId, estudianteId, anotacionId);
  const corregir = PARAMS.some((clave) => params.get(clave) !== (canonica[clave] ?? null));
  return { cursoId, estudianteId, anotacionId, corregir };
}

/** Omite lo nulo. Un estudiante sin curso o un panel sin estudiante no se escriben. */
export function aQueryParams(cursoId: number | null, estudianteId: number | null, anotacionId: number | null = null): Params {
  const params: Params = {};
  if (cursoId === null) return params;
  params['curso'] = String(cursoId);
  if (estudianteId === null) return params;
  params['estudiante'] = String(estudianteId);
  if (anotacionId !== null) params['anotacion'] = String(anotacionId);
  return params;
}

function enteroPositivo(valor: string | null): number | null {
  if (valor === null || !/^\d+$/.test(valor)) return null;
  const numero = Number(valor);
  return Number.isSafeInteger(numero) && numero > 0 ? numero : null;
}
