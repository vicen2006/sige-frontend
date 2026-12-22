import { NOTA_DECIMALES, NOTA_MAX, NOTA_MIN } from '../core/notas/notas.models';

/**
 * Notas chilenas (1,0–7,0) escritas por la persona.
 *
 * Se aceptan coma o punto como separador decimal y se muestran siempre con coma.
 * El signo menos se acepta solo para responder "fuera de rango" en vez de "no es un número".
 */
const NOTA_ESCRITA = /^-?\d+(?:[.,](\d+))?$/;

export type MotivoNotaInvalida = 'formato' | 'decimales' | 'rango';

export type NotaLeida =
  | { tipo: 'vacia' }
  | { tipo: 'valida'; valor: number }
  | { tipo: 'invalida'; motivo: MotivoNotaInvalida; mensaje: string };

export const MENSAJES_NOTA: Record<MotivoNotaInvalida, string> = {
  formato: 'Escribe un número, por ejemplo 5,5',
  decimales: 'Usa un decimal como máximo, por ejemplo 5,5',
  rango: `La nota debe estar entre ${formatearNota(NOTA_MIN)} y ${formatearNota(NOTA_MAX)}`,
};

/** `" 5,5 "` → 5.5. Un texto vacío (o solo espacios) es `vacia`: decidir si vale depende de la fila. */
export function leerNota(texto: string): NotaLeida {
  const limpio = texto.trim();
  if (limpio === '') return { tipo: 'vacia' };

  const partes = NOTA_ESCRITA.exec(limpio);
  if (partes === null) return invalida('formato');
  if ((partes[1]?.length ?? 0) > NOTA_DECIMALES) return invalida('decimales');

  const valor = Number(limpio.replace(',', '.'));
  if (valor < NOTA_MIN || valor > NOTA_MAX) return invalida('rango');
  return { tipo: 'valida', valor };
}

/** 5 → `"5,0"`; 5.5 → `"5,5"`. */
export function formatearNota(valor: number): string {
  return valor.toFixed(NOTA_DECIMALES).replace('.', ',');
}

function invalida(motivo: MotivoNotaInvalida): NotaLeida {
  return { tipo: 'invalida', motivo, mensaje: MENSAJES_NOTA[motivo] };
}
