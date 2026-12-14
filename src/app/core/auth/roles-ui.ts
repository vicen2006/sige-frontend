import { Rol, RolSesion } from './auth.models';

export const ORDEN_ROLES: Rol[] =
  ['DIRECTIVO', 'ADMINISTRATIVO', 'DOCENTE', 'INSPECTOR', 'APODERADO', 'ESTUDIANTE'];

export interface InfoRol { titulo: string; descripcion: string; icono: string; }

/** `icono` es el nombre del archivo en `public/iconos-ui/`, sin extensión. */
export const INFO_ROL: Record<Rol, InfoRol> = {
  DIRECTIVO: {
    titulo: 'Directivo',
    descripcion: 'Aprueba solicitudes, cierra períodos y revisa la auditoría.',
    icono: 'sige-libro-clases',
  },
  ADMINISTRATIVO: {
    titulo: 'Administrativo',
    descripcion: 'Gestiona personas, matrículas y la estructura académica.',
    icono: 'clipboard-list',
  },
  DOCENTE: {
    titulo: 'Docente',
    descripcion: 'Evalúa, registra anotaciones y se comunica con los apoderados.',
    icono: 'notebook-pen',
  },
  INSPECTOR: {
    titulo: 'Inspector',
    descripcion: 'Supervisa las anotaciones y la convivencia escolar.',
    icono: 'sige-anotacion',
  },
  APODERADO: {
    titulo: 'Apoderado',
    descripcion: 'Revisa las notas, anotaciones y mensajes de tus estudiantes.',
    icono: 'sige-apoderado',
  },
  ESTUDIANTE: {
    titulo: 'Estudiante',
    descripcion: 'Revisa tus notas, anotaciones y mensajes.',
    icono: 'graduation-cap',
  },
};

/** Un rol por nombre (el de menor personaRolId), en el orden de ORDEN_ROLES. */
export function rolesUnicos(roles: RolSesion[]): RolSesion[] {
  const porRol = new Map<Rol, RolSesion>();
  for (const r of roles) {
    const actual = porRol.get(r.rol);
    if (!actual || r.personaRolId < actual.personaRolId) porRol.set(r.rol, r);
  }
  return ORDEN_ROLES.flatMap(rol => {
    const r = porRol.get(rol);
    return r ? [r] : [];
  });
}
