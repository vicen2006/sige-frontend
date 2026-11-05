/**
 * SIGE Escolar — regla de avatares (sin fotos: son menores de edad).
 *
 * Iniciales: primera letra del primer nombre + primera letra del primer apellido.
 *   "María José", "de la Fuente", "Rojas"  →  "MF"
 *   Se omiten partículas (de, del, la, las, los, y, van, von, da, di, e).
 *
 * Color: se deriva del personaId, NO del nombre. Una Persona tiene un solo color
 * en todos sus roles y no cambia si se corrige un nombre mal escrito.
 *
 * Paleta: 8 tonos con contraste ≥ 5.5:1 contra AVATAR_TEXTO. Sin rojos
 * (en SIGE el rojo significa error o nota bajo 4,0).
 */
export const AVATAR_COLORES = [
  '#1F3F8F', // tinta
  '#2E6B5E', // pizarra verde
  '#6B4E9B', // violeta
  '#8A5A1F', // ocre
  '#2F6690', // azul acero
  '#5E6B2E', // oliva
  '#8C3F6E', // ciruela
  '#3F5A73', // grafito
] as const;

export const AVATAR_TEXTO = '#FDFAF3';

const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'van', 'von', 'da', 'di', 'e']);

export interface PersonaAvatar {
  personaId: number | string;
  nombres: string;
  apellidos: string;
}

export interface AvatarVista {
  texto: string;
  fondo: string;
  color: string;
}

function primeraLetra(texto = ''): string {
  const palabra = texto
    .trim()
    .split(/\s+/)
    .find((p) => p && !PARTICULAS.has(p.toLowerCase()));
  return palabra ? palabra.charAt(0).toLocaleUpperCase('es-CL') : '';
}

export function iniciales(p: Pick<PersonaAvatar, 'nombres' | 'apellidos'>): string {
  return primeraLetra(p.nombres) + primeraLetra(p.apellidos) || '?';
}

/** FNV-1a de 32 bits: estable entre navegadores. */
function fnv1a(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

export function colorAvatar(personaId: number | string): string {
  return AVATAR_COLORES[fnv1a(String(personaId)) % AVATAR_COLORES.length];
}

export function avatar(p: PersonaAvatar): AvatarVista {
  return { texto: iniciales(p), fondo: colorAvatar(p.personaId), color: AVATAR_TEXTO };
}
