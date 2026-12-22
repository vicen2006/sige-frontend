import { CrearCalificacionRequest, NOTA_DECIMALES } from '../../../core/notas/notas.models';
import { leerNota } from '../../../shared/nota';
import { FilaCalificacion } from './filas-calificacion';

export const MENSAJE_NOTA_BORRADA =
  'Una nota guardada no se puede borrar. Escribe otra nota o deshaz el cambio.';

export type OperacionCalificacion =
  | { tipo: 'crear'; estudianteId: number; datos: CrearCalificacionRequest }
  | { tipo: 'modificar'; estudianteId: number; calificacionId: number; resultado: number };

export type CambiosCalificacion =
  | { tipo: 'invalidas'; errores: { estudianteId: number; mensaje: string }[] }
  | { tipo: 'operaciones'; operaciones: OperacionCalificacion[] };

type FilaLeible = Pick<FilaCalificacion, 'texto' | 'guardada'>;

const ESCALA = 10 ** NOTA_DECIMALES;

/** Compara a un decimal: 5 y 5.0 son la misma nota. */
function mismaNota(a: number, b: number): boolean {
  return Math.round(a * ESCALA) === Math.round(b * ESCALA);
}

/** Mensaje de error de la fila, o `null` si lo escrito se puede enviar (o no hay nada que enviar). */
export function validarFila(fila: FilaLeible): string | null {
  const leida = leerNota(fila.texto);
  if (leida.tipo === 'invalida') return leida.mensaje;
  if (leida.tipo === 'vacia' && fila.guardada !== null) return MENSAJE_NOTA_BORRADA;
  return null;
}

/**
 * Una fila está cambiada si lo escrito difiere de la nota guardada.
 * "5" y "5,0" no cuentan como cambio; un texto inválido sí, porque queda pendiente.
 */
export function filaCambiada(fila: FilaLeible): boolean {
  const leida = leerNota(fila.texto);
  if (leida.tipo === 'vacia') return fila.guardada !== null;
  if (leida.tipo === 'invalida') return true;
  return fila.guardada === null || !mismaNota(leida.valor, fila.guardada);
}

/**
 * Operaciones para guardar las filas cambiadas: POST sin `calificacionId`, PATCH con él.
 * Si alguna fila cambiada es inválida no se arma ninguna operación: se devuelven los errores en orden.
 */
export function armarCambios(
  evaluacionId: number,
  filas: readonly Pick<FilaCalificacion, 'estudianteId' | 'calificacionId' | 'texto' | 'guardada'>[],
): CambiosCalificacion {
  const cambiadas = filas.filter(filaCambiada);

  const errores = cambiadas.flatMap((fila) => {
    const mensaje = validarFila(fila);
    return mensaje === null ? [] : [{ estudianteId: fila.estudianteId, mensaje }];
  });
  if (errores.length > 0) return { tipo: 'invalidas', errores };

  const operaciones = cambiadas.flatMap((fila): OperacionCalificacion[] => {
    const leida = leerNota(fila.texto);
    if (leida.tipo !== 'valida') return [];
    const { estudianteId, calificacionId } = fila;
    return calificacionId === null
      ? [{ tipo: 'crear', estudianteId, datos: { evaluacionId, estudianteId, resultado: leida.valor } }]
      : [{ tipo: 'modificar', estudianteId, calificacionId, resultado: leida.valor }];
  });
  return { tipo: 'operaciones', operaciones };
}
