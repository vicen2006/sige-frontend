import { Evaluacion } from '../../core/notas/notas.models';

/** "30 %". Espacio duro para que el número y el signo no se separen al cortar la línea. */
export function porcentaje(valor: number): string {
  return `${valor} %`;
}

export function sumaPonderaciones(evaluaciones: readonly Pick<Evaluacion, 'ponderacion'>[]): number {
  return evaluaciones.reduce((suma, e) => suma + e.ponderacion, 0);
}

/**
 * Línea neutra bajo "Suma de ponderaciones": informa, no es un error (el backend no exige 100).
 *   menor que 100  "Faltan 20 % para llegar a 100 %"
 *   igual a 100    "Las ponderaciones suman 100 %"
 *   mayor que 100  "Supera el 100 % por 10"
 */
export function textoSuma(suma: number): string {
  if (suma < 100) return `Faltan ${porcentaje(100 - suma)} para llegar a ${porcentaje(100)}`;
  if (suma === 100) return `Las ponderaciones suman ${porcentaje(100)}`;
  return `Supera el ${porcentaje(100)} por ${suma - 100}`;
}
