import { SubperiodoAcademico } from '../../core/academico/academico.models';

/** Por `fechaInicio` ascendente. Las fechas `AAAA-MM-DD` se comparan como texto. */
export function ordenarSubperiodos(
  subperiodos: readonly SubperiodoAcademico[],
): SubperiodoAcademico[] {
  return [...subperiodos].sort((a, b) => a.fechaInicio.localeCompare(b.fechaInicio) || a.id - b.id);
}

/**
 * Subperiodo que se elige cuando la URL no trae uno válido, en este orden:
 * el que contiene `hoy`; si no, el primero ABIERTO; si no, el último. Sin subperiodos, `null`.
 * `hoy` va en `AAAA-MM-DD` (ver `hoyIso`).
 */
export function subperiodoPorDefecto(
  subperiodos: readonly SubperiodoAcademico[],
  hoy: string,
): SubperiodoAcademico | null {
  const ordenados = ordenarSubperiodos(subperiodos);
  return (
    ordenados.find((s) => s.fechaInicio <= hoy && hoy <= s.fechaTermino) ??
    ordenados.find((s) => s.estado === 'ABIERTO') ??
    ordenados.at(-1) ??
    null
  );
}
