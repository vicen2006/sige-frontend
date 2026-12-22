import {
  Calificacion,
  CrearCalificacionRequest,
  NOTA_APROBACION,
  NOTA_DECIMALES,
} from '../../../core/notas/notas.models';
import { formatearNota, leerNota } from '../../../shared/nota';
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

/** Nota válida bajo 4,0 en lo escrito (o en la guardada, que llega ya escrita en el campo). */
export function bajoAprobacion(texto: string): boolean {
  const leida = leerNota(texto);
  return leida.tipo === 'valida' && leida.valor < NOTA_APROBACION;
}

/** Al escribir: el error se mantiene hasta salir del campo; el estado sigue a lo escrito. */
export function escribirEnFila(fila: FilaCalificacion, texto: string): FilaCalificacion {
  const conTexto = { ...fila, texto };
  if (fila.error !== null) return { ...conTexto, estado: 'error' };
  return { ...conTexto, estado: filaCambiada(conTexto) ? 'cambiada' : 'sin-cambios' };
}

/** Al salir del campo: valida y, si lo escrito es una nota válida, la deja como "5,0" / "5,5". */
export function salirDeFila(fila: FilaCalificacion): FilaCalificacion {
  const error = validarFila(fila);
  const leida = leerNota(fila.texto);
  const texto = leida.tipo === 'valida' ? formatearNota(leida.valor) : fila.texto;
  const normalizada = { ...fila, texto, error };
  if (error !== null) return { ...normalizada, estado: 'error' };
  if (filaCambiada(normalizada)) return { ...normalizada, estado: 'cambiada' };
  // Salir de una fila recién guardada sin tocarla no borra el "Guardada".
  return { ...normalizada, estado: fila.estado === 'guardada' ? 'guardada' : 'sin-cambios' };
}

/** Escape: vuelve a la nota guardada (o al campo vacío) y quita el error. */
export function restaurarFila(fila: FilaCalificacion): FilaCalificacion {
  return {
    ...fila,
    texto: fila.guardada === null ? '' : formatearNota(fila.guardada),
    estado: 'sin-cambios',
    error: null,
  };
}

/** Pendiente de guardar: cambiada o con un error a la vista. Lo usan el contador y la salida sin guardar. */
export function filaPendiente(fila: FilaCalificacion): boolean {
  return fila.error !== null || filaCambiada(fila);
}

/** Texto de la columna Estado. Sin cambios queda vacío. */
export function textoEstado(fila: Pick<FilaCalificacion, 'estado' | 'error'>): string {
  if (fila.error !== null) return fila.error;
  switch (fila.estado) {
    case 'cambiada': return 'Sin guardar';
    case 'guardando': return 'Guardando…';
    case 'guardada': return 'Guardada';
    default: return '';
  }
}

/** "1 cambio sin guardar", "3 cambios sin guardar". */
export function textoCambios(cantidad: number): string {
  if (cantidad === 0) return 'No hay cambios sin guardar';
  return `${cantidad} ${cantidad === 1 ? 'cambio' : 'cambios'} sin guardar`;
}

/** "Revisa 1 nota antes de guardar", "Revisa 2 notas antes de guardar". */
export function textoRevisar(cantidad: number): string {
  return `Revisa ${cantidad} ${cantidad === 1 ? 'nota' : 'notas'} antes de guardar`;
}

/** "Se guardaron 38 notas" o "Se guardaron 38 notas. 2 no se pudieron guardar." */
export function textoResultado(guardadas: number, fallidas: number): string {
  const fallo = fallidas === 1 ? '1 no se pudo guardar.' : `${fallidas} no se pudieron guardar.`;
  if (guardadas === 0) return fallidas === 1 ? 'No se pudo guardar la nota.' : `No se pudieron guardar las ${fallidas} notas.`;
  const exito = guardadas === 1 ? 'Se guardó 1 nota' : `Se guardaron ${guardadas} notas`;
  return fallidas === 0 ? exito : `${exito}. ${fallo}`;
}

export function mensajeConflicto(resultado: number): string {
  return `Este estudiante ya tenía nota (${formatearNota(resultado)}). Guarda de nuevo para reemplazarla.`;
}

/** El servidor confirmó la nota: lo escrito pasa a ser lo guardado. */
export function marcarGuardada(fila: FilaCalificacion, calificacionId: number, resultado: number): FilaCalificacion {
  return { ...fila, calificacionId, guardada: resultado, estado: 'guardada', error: null };
}

/** Error del servidor: la fila sigue editable con lo escrito y el mensaje. */
export function marcarFallida(fila: FilaCalificacion, mensaje: string): FilaCalificacion {
  return { ...fila, estado: 'error', error: mensaje };
}

/**
 * 409 al crear: otra sesión ya puso nota. La del servidor pasa a ser la guardada y lo escrito queda como cambio,
 * así el siguiente "Guardar" la modifica (PATCH).
 */
export function resolverConflicto(fila: FilaCalificacion, servidor: Calificacion): FilaCalificacion {
  return {
    ...fila,
    calificacionId: servidor.id,
    guardada: servidor.resultado,
    estado: 'error',
    error: mensajeConflicto(servidor.resultado),
  };
}

/** Tras recargar las notas: toma el id y la nota del servidor sin tocar lo escrito, el estado ni el error. */
export function tomarDelServidor(fila: FilaCalificacion, servidor: Calificacion | undefined): FilaCalificacion {
  return servidor ? { ...fila, calificacionId: servidor.id, guardada: servidor.resultado } : fila;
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
