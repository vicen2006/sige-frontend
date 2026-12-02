import { HttpErrorResponse } from '@angular/common/http';
import { ErrorSesion } from './auth.models';
import { traducirErrorLogin } from './errores-login';

describe('traducirErrorLogin', () => {
  it('traduce un 401 a credenciales', () => {
    expect(traducirErrorLogin(new HttpErrorResponse({ status: 401 }))).toBe('credenciales');
  });

  it('traduce el estado 0 a red', () => {
    expect(traducirErrorLogin(new HttpErrorResponse({ status: 0 }))).toBe('red');
  });

  it('traduce 500 y 502 a otro', () => {
    expect(traducirErrorLogin(new HttpErrorResponse({ status: 500 }))).toBe('otro');
    expect(traducirErrorLogin(new HttpErrorResponse({ status: 502 }))).toBe('otro');
  });

  it('traduce ErrorSesion sin-roles a sin-roles', () => {
    expect(traducirErrorLogin(new ErrorSesion('sin-roles'))).toBe('sin-roles');
  });

  it('traduce ErrorSesion token-invalido a otro', () => {
    expect(traducirErrorLogin(new ErrorSesion('token-invalido'))).toBe('otro');
  });

  it('traduce un error que no es HTTP a otro', () => {
    expect(traducirErrorLogin(new Error('boom'))).toBe('otro');
    expect(traducirErrorLogin(null)).toBe('otro');
  });
});
