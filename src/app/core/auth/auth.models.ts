export type Rol =
  | 'ESTUDIANTE' | 'APODERADO' | 'DOCENTE'
  | 'INSPECTOR' | 'ADMINISTRATIVO' | 'DIRECTIVO';

export type MotivoCierre = 'vencida' | 'rechazada'; // sin motivo = cierre voluntario

export class ErrorSesion extends Error {
  constructor(readonly causa: 'sin-roles' | 'token-invalido') { super(causa); }
}

export interface LoginRequest { usuario: string; password: string; }

export interface LoginResponse {
  token: string; tipo: string; personaId: number; usuario: string; roles: string[];
}

export interface RolSesion { personaRolId: number; rol: Rol; }

export interface Sesion {
  token: string;
  personaId: number;      // claim `sub`
  usuario: string;        // claim `usuario`
  expiraEn: number;       // claim `exp`, en milisegundos
  roles: RolSesion[];     // claim `roles`, solo los roles conocidos
}
