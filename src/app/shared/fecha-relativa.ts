/**
 * Fecha relativa para listas (notificaciones, mensajes).
 *
 *   < 1 minuto           "hace un momento"   (también si la fecha viene del futuro)
 *   < 1 hora             "hace N minutos"
 *   mismo día            "hace N horas"
 *   día anterior         "ayer"
 *   < 7 días             "hace N días"
 *   desde 7 días         "3 de diciembre" / "3 de diciembre de 2025" si no es el año actual
 *
 * Los días se cuentan por calendario local, no por bloques de 24 horas:
 * a las 00:30, algo de las 22:00 de la noche anterior es "ayer".
 */
const LOCALE = 'es-CL';
const MINUTO = 60_000;
const HORA = 60 * MINUTO;

const relativa = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'always' });
const diaMes = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'long' });
const diaMesAnio = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' });

function inicioDelDia(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** Días de calendario entre dos fechas; Math.round absorbe los cambios de horario. */
function diasDeCalendario(desde: Date, hasta: Date): number {
  return Math.round((inicioDelDia(hasta) - inicioDelDia(desde)) / (24 * HORA));
}

export function formatearFechaRelativa(iso: string, ahora: Date): string {
  const fecha = new Date(iso);
  const diferencia = ahora.getTime() - fecha.getTime();

  if (diferencia < MINUTO) return 'hace un momento';
  if (diferencia < HORA) return relativa.format(-Math.floor(diferencia / MINUTO), 'minute');

  const dias = diasDeCalendario(fecha, ahora);
  if (dias === 0) return relativa.format(-Math.floor(diferencia / HORA), 'hour');
  if (dias === 1) return 'ayer';
  if (dias < 7) return relativa.format(-dias, 'day');

  return fecha.getFullYear() === ahora.getFullYear() ? diaMes.format(fecha) : diaMesAnio.format(fecha);
}
