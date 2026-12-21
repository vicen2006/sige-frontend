/**
 * Fechas de calendario (`AAAA-MM-DD`, sin hora) como las entrega el backend.
 *
 * Se tratan como texto: nunca `new Date('AAAA-MM-DD')`, que las interpreta en UTC
 * y en Chile las corre un día hacia atrás. Como texto también se comparan bien (`<`, `>`).
 */
const FECHA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

/** `2026-03-03` → `03-03-2026`. Un texto que no tiene ese formato se devuelve tal cual. */
export function formatearFecha(iso: string): string {
  const partes = FECHA_ISO.exec(iso);
  if (partes === null) return iso;
  const [, anio, mes, dia] = partes;
  return `${dia}-${mes}-${anio}`;
}

/** Fecha de hoy en `AAAA-MM-DD` según el calendario local, no el de UTC. */
export function hoyIso(ahora: Date = new Date()): string {
  const anio = ahora.getFullYear();
  const mes = String(ahora.getMonth() + 1).padStart(2, '0');
  const dia = String(ahora.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}
