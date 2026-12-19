import { Anotacion } from '../../core/anotaciones/anotaciones.models';
import { puedeModificarOAnular } from './permisos-anotacion';

const VIGENTE: Anotacion = {
  id: 1,
  estudianteId: 30,
  autorPersonaRolId: 4,
  categoria: 'NEGATIVA',
  gravedad: 'LEVE',
  descripcion: 'Texto',
  fechaCreacion: '2026-12-17T10:30:00',
  estado: 'VIGENTE',
  motivoAnulacion: null,
};
const ANULADA: Anotacion = { ...VIGENTE, estado: 'ANULADA', motivoAnulacion: 'Error' };

describe('puedeModificarOAnular', () => {
  it('DOCENTE autor sí', () => {
    expect(puedeModificarOAnular(VIGENTE, { personaRolId: 4, rol: 'DOCENTE' })).toBe(true);
  });

  it('DOCENTE que no es el autor no', () => {
    expect(puedeModificarOAnular(VIGENTE, { personaRolId: 9, rol: 'DOCENTE' })).toBe(false);
  });

  it('INSPECTOR sí, aunque no sea el autor', () => {
    expect(puedeModificarOAnular(VIGENTE, { personaRolId: 9, rol: 'INSPECTOR' })).toBe(true);
  });

  it('DIRECTIVO no, aunque coincida el personaRolId', () => {
    expect(puedeModificarOAnular(VIGENTE, { personaRolId: 4, rol: 'DIRECTIVO' })).toBe(false);
  });

  it('otros roles y sin rol activo no', () => {
    expect(puedeModificarOAnular(VIGENTE, { personaRolId: 4, rol: 'ADMINISTRATIVO' })).toBe(false);
    expect(puedeModificarOAnular(VIGENTE, { personaRolId: 4, rol: 'APODERADO' })).toBe(false);
    expect(puedeModificarOAnular(VIGENTE, null)).toBe(false);
  });

  it('ANULADA no, ni para el autor ni para INSPECTOR', () => {
    expect(puedeModificarOAnular(ANULADA, { personaRolId: 4, rol: 'DOCENTE' })).toBe(false);
    expect(puedeModificarOAnular(ANULADA, { personaRolId: 9, rol: 'INSPECTOR' })).toBe(false);
  });
});
