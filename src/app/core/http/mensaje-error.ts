import { HttpErrorResponse } from '@angular/common/http';

export type TipoError =
  | 'sesion' | 'permiso' | 'no-encontrado' | 'solicitud-invalida'
  | 'regla' | 'conexion' | 'inesperado';

export interface ErrorDescrito { tipo: TipoError; mensaje: string; reintentable: boolean; }

const LARGO_MAXIMO_MENSAJE = 300;

const DESCRITOS: Record<Exclude<TipoError, 'regla'>, ErrorDescrito> = {
  sesion: { tipo: 'sesion', mensaje: 'Tu sesión terminó. Vuelve a ingresar.', reintentable: false },
  permiso: { tipo: 'permiso', mensaje: 'No tienes permiso para hacer esto.', reintentable: false },
  'no-encontrado': { tipo: 'no-encontrado', mensaje: 'No encontramos lo que buscas.', reintentable: false },
  'solicitud-invalida': {
    tipo: 'solicitud-invalida', mensaje: 'Revisa los datos e inténtalo de nuevo.', reintentable: false,
  },
  conexion: {
    tipo: 'conexion',
    mensaje: 'No pudimos conectarnos. Revisa tu conexión e inténtalo de nuevo.',
    reintentable: true,
  },
  inesperado: {
    tipo: 'inesperado',
    mensaje: 'Algo salió mal de nuestro lado. Inténtalo de nuevo en un momento.',
    reintentable: true,
  },
};

const MENSAJE_REGLA_GENERICO = 'No se pudo completar la acción.';

export function describirError(error: unknown): ErrorDescrito {
  if (!(error instanceof HttpErrorResponse)) return DESCRITOS.inesperado;
  switch (error.status) {
    case 0: return DESCRITOS.conexion;
    case 400: return DESCRITOS['solicitud-invalida'];
    case 401: return DESCRITOS.sesion;
    case 403: return DESCRITOS.permiso;
    case 404: return DESCRITOS['no-encontrado'];
    case 409:
    case 422:
      return { tipo: 'regla', mensaje: mensajeValido(error.error) ?? MENSAJE_REGLA_GENERICO, reintentable: false };
    default: return DESCRITOS.inesperado;
  }
}

// El cuerpo de error del backend es `{ timestamp, status, error, mensaje }` (docs/api-contrato.md).
function mensajeValido(cuerpo: unknown): string | null {
  if (typeof cuerpo !== 'object' || cuerpo === null || !('mensaje' in cuerpo)) return null;
  const { mensaje } = cuerpo;
  if (typeof mensaje !== 'string') return null;
  const texto = mensaje.trim();
  if (!texto || texto.length > LARGO_MAXIMO_MENSAJE || texto.includes('Exception')) return null;
  return texto;
}
