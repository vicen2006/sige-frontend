import { HttpErrorResponse } from '@angular/common/http';
import { describirError } from './mensaje-error';

function http(status: number, mensaje?: unknown): HttpErrorResponse {
  const error = mensaje === undefined ? undefined : { timestamp: '2026-12-15T10:00:00', status, error: 'x', mensaje };
  return new HttpErrorResponse({ status, error });
}

const INESPERADO = 'Algo salió mal de nuestro lado. Inténtalo de nuevo en un momento.';

describe('describirError', () => {
  it('traduce un 401 a sesion', () => {
    expect(describirError(http(401))).toEqual({
      tipo: 'sesion', mensaje: 'Tu sesión terminó. Vuelve a ingresar.', reintentable: false,
    });
  });

  it('traduce un 403 a permiso, sin usar el mensaje del backend', () => {
    expect(describirError(http(403, 'Acceso denegado al recurso'))).toEqual({
      tipo: 'permiso', mensaje: 'No tienes permiso para hacer esto.', reintentable: false,
    });
  });

  it('traduce un 404 a no-encontrado', () => {
    expect(describirError(http(404))).toEqual({
      tipo: 'no-encontrado', mensaje: 'No encontramos lo que buscas.', reintentable: false,
    });
  });

  it('traduce un 400 a solicitud-invalida', () => {
    expect(describirError(http(400))).toEqual({
      tipo: 'solicitud-invalida', mensaje: 'Revisa los datos e inténtalo de nuevo.', reintentable: false,
    });
  });

  it('muestra tal cual el mensaje válido de un 409 y de un 422', () => {
    expect(describirError(http(409, 'La nota ya fue aprobada.'))).toEqual({
      tipo: 'regla', mensaje: 'La nota ya fue aprobada.', reintentable: false,
    });
    expect(describirError(http(422, 'La fecha no puede ser futura.'))).toEqual({
      tipo: 'regla', mensaje: 'La fecha no puede ser futura.', reintentable: false,
    });
  });

  it('usa el texto genérico en un 409 o 422 sin mensaje', () => {
    expect(describirError(http(409))).toEqual({
      tipo: 'regla', mensaje: 'No se pudo completar la acción.', reintentable: false,
    });
    expect(describirError(http(422)).mensaje).toBe('No se pudo completar la acción.');
  });

  it('traduce el estado 0 a conexion, reintentable', () => {
    expect(describirError(http(0))).toEqual({
      tipo: 'conexion',
      mensaje: 'No pudimos conectarnos. Revisa tu conexión e inténtalo de nuevo.',
      reintentable: true,
    });
  });

  it('traduce 500 y 503 a inesperado, reintentable, sin usar el mensaje del backend', () => {
    expect(describirError(http(500, 'Error interno'))).toEqual({
      tipo: 'inesperado', mensaje: INESPERADO, reintentable: true,
    });
    expect(describirError(http(503)).tipo).toBe('inesperado');
  });

  it('traduce otros códigos HTTP a inesperado', () => {
    expect(describirError(http(405)).tipo).toBe('inesperado');
  });

  it('descarta un mensaje que contiene la palabra Exception', () => {
    const descrito = describirError(http(422, 'java.lang.IllegalStateException: estado inválido'));
    expect(descrito.mensaje).toBe('No se pudo completar la acción.');
  });

  it('descarta un mensaje de más de 300 caracteres', () => {
    expect(describirError(http(409, 'a'.repeat(301))).mensaje).toBe('No se pudo completar la acción.');
    expect(describirError(http(409, 'a'.repeat(300))).mensaje).toBe('a'.repeat(300));
  });

  it('descarta un mensaje vacío o que no es texto', () => {
    expect(describirError(http(422, '')).mensaje).toBe('No se pudo completar la acción.');
    expect(describirError(http(422, '   ')).mensaje).toBe('No se pudo completar la acción.');
    expect(describirError(http(422, 42)).mensaje).toBe('No se pudo completar la acción.');
  });

  it('acepta un HttpErrorResponse sin cuerpo', () => {
    expect(describirError(new HttpErrorResponse({ status: 422 })).mensaje).toBe('No se pudo completar la acción.');
    expect(describirError(new HttpErrorResponse({ status: 500 })).tipo).toBe('inesperado');
  });

  it('traduce un error que no es HTTP a inesperado', () => {
    expect(describirError(new Error('boom'))).toEqual({
      tipo: 'inesperado', mensaje: INESPERADO, reintentable: true,
    });
    expect(describirError(null).tipo).toBe('inesperado');
    expect(describirError('texto').tipo).toBe('inesperado');
  });
});
