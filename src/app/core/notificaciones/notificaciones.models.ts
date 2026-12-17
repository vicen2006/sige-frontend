export type EstadoNotificacion = 'ENVIADA' | 'LEIDA';

// Refleja NotificacionResponse de docs/api-contrato.md
export interface Notificacion {
  id: number;
  destinatarioPersonaId: number;
  tipoEvento: string;
  contenido: string;
  estado: EstadoNotificacion;
  fechaCreacion: string; // ISO
  fechaLectura: string | null; // el contrato dice string; para ENVIADA puede venir nula
}

export type EstadoCargaNotificaciones = 'inicial' | 'cargando' | 'listo' | 'error';
