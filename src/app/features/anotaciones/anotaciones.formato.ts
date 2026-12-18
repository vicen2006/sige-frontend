import { CategoriaAnotacion, EstadoAnotacion, GravedadAnotacion } from '../../core/anotaciones/anotaciones.models';

export const ETIQUETA_CATEGORIA: Record<CategoriaAnotacion, string> = {
  POSITIVA: 'Positiva',
  NEGATIVA: 'Negativa',
  ACADEMICA: 'Académica',
};

export const ETIQUETA_GRAVEDAD: Record<GravedadAnotacion, string> = {
  LEVE: 'Leve',
  GRAVE: 'Grave',
  GRAVISIMA: 'Gravísima',
};

export const ETIQUETA_ESTADO: Record<EstadoAnotacion, string> = {
  VIGENTE: 'Vigente',
  ANULADA: 'Anulada',
};

/** GRAVE y GRAVISIMA se marcan con rojo de alerta e icono, además del texto. */
export function esGravedadAlta(gravedad: GravedadAnotacion | null): boolean {
  return gravedad === 'GRAVE' || gravedad === 'GRAVISIMA';
}

const FECHA_HORA = new Intl.DateTimeFormat('es-CL', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** `dd-mm-aaaa HH:mm`. La fecha del backend viene sin zona y se toma como hora local. */
export function formatearFechaHora(iso: string): string {
  const partes = Object.fromEntries(
    FECHA_HORA.formatToParts(new Date(iso))
      .filter((parte) => parte.type !== 'literal')
      .map((parte) => [parte.type, parte.value]),
  );
  return `${partes['day']}-${partes['month']}-${partes['year']} ${partes['hour']}:${partes['minute']}`;
}
