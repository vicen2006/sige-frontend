import { Rol, RolSesion } from './auth.models';
import { INFO_ROL, ORDEN_ROLES, rolesUnicos } from './roles-ui';

describe('rolesUnicos', () => {
  it('devuelve un solo rol tal cual', () => {
    const roles: RolSesion[] = [{ personaRolId: 7, rol: 'DOCENTE' }];
    expect(rolesUnicos(roles)).toEqual([{ personaRolId: 7, rol: 'DOCENTE' }]);
  });

  it('ordena dos roles distintos según el orden fijo', () => {
    const roles: RolSesion[] = [
      { personaRolId: 3, rol: 'APODERADO' },
      { personaRolId: 9, rol: 'DIRECTIVO' },
    ];
    expect(rolesUnicos(roles)).toEqual([
      { personaRolId: 9, rol: 'DIRECTIVO' },
      { personaRolId: 3, rol: 'APODERADO' },
    ]);
  });

  it('deja el de menor personaRolId cuando el rol se repite', () => {
    const roles: RolSesion[] = [
      { personaRolId: 12, rol: 'DOCENTE' },
      { personaRolId: 4, rol: 'DOCENTE' },
      { personaRolId: 8, rol: 'DOCENTE' },
    ];
    expect(rolesUnicos(roles)).toEqual([{ personaRolId: 4, rol: 'DOCENTE' }]);
  });

  it('devuelve una lista vacía si no hay roles', () => {
    expect(rolesUnicos([])).toEqual([]);
  });

  it('no modifica la lista recibida', () => {
    const roles: RolSesion[] = [
      { personaRolId: 2, rol: 'ESTUDIANTE' },
      { personaRolId: 1, rol: 'DOCENTE' },
    ];
    const copia = structuredClone(roles);
    rolesUnicos(roles);
    expect(roles).toEqual(copia);
  });
});

describe('INFO_ROL', () => {
  it('tiene entrada para los seis roles', () => {
    const roles: Rol[] = ['ESTUDIANTE', 'APODERADO', 'DOCENTE', 'INSPECTOR', 'ADMINISTRATIVO', 'DIRECTIVO'];
    for (const rol of roles) {
      expect(INFO_ROL[rol].titulo).toBeTruthy();
      expect(INFO_ROL[rol].descripcion).toBeTruthy();
      expect(INFO_ROL[rol].icono).toBeTruthy();
    }
    expect(Object.keys(INFO_ROL)).toHaveLength(6);
    expect(ORDEN_ROLES).toHaveLength(6);
  });
});
