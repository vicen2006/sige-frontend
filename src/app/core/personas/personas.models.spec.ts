import { crearNombrePersona } from './personas.models';

describe('crearNombrePersona', () => {
  it('arma nombreCompleto como "Nombres Apellidos"', () => {
    const nombre = crearNombrePersona({ id: 5, nombres: 'Pedro', apellidos: 'Soto Muñoz' });
    expect(nombre.nombreCompleto).toBe('Pedro Soto Muñoz');
  });

  it('arma nombreLista como "Apellidos, Nombres"', () => {
    const nombre = crearNombrePersona({ id: 5, nombres: 'Pedro', apellidos: 'Soto Muñoz' });
    expect(nombre.nombreLista).toBe('Soto Muñoz, Pedro');
  });

  it('respeta los apellidos con partículas', () => {
    const nombre = crearNombrePersona({ id: 12, nombres: 'María José', apellidos: 'de la Fuente Rojas' });
    expect(nombre).toEqual({
      personaId: 12,
      nombres: 'María José',
      apellidos: 'de la Fuente Rojas',
      nombreCompleto: 'María José de la Fuente Rojas',
      nombreLista: 'de la Fuente Rojas, María José',
    });
  });

  it('descarta RUT, correo, teléfono y fecha de nacimiento aunque vengan', () => {
    const respuesta = {
      id: 3,
      rutDocumentoIdentidad: '12.345.678-9',
      nombres: 'Ana',
      apellidos: 'Pérez',
      fechaNacimiento: '2012-04-01',
      email: 'ana@colegio.cl',
      telefono: '+56911111111',
      usuario: 'aperez',
    };
    const nombre = crearNombrePersona(respuesta);
    expect(Object.keys(nombre).sort()).toEqual(
      ['apellidos', 'nombreCompleto', 'nombreLista', 'nombres', 'personaId'],
    );
    const texto = JSON.stringify(nombre);
    for (const sensible of ['12.345.678-9', '2012-04-01', 'ana@colegio.cl', '+56911111111']) {
      expect(texto).not.toContain(sensible);
    }
  });
});
