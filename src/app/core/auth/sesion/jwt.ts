import { Rol, RolSesion, Sesion } from '../auth.models';

const ROLES_CONOCIDOS: readonly string[] = [
  'ESTUDIANTE', 'APODERADO', 'DOCENTE', 'INSPECTOR', 'ADMINISTRATIVO', 'DIRECTIVO',
];

function esRolConocido(valor: unknown): valor is Rol {
  return typeof valor === 'string' && ROLES_CONOCIDOS.includes(valor);
}

function decodificarBase64Url(texto: string): string {
  const base64 = texto.replace(/-/g, '+').replace(/_/g, '/');
  const relleno = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  const binario = atob(relleno);
  const bytes = Uint8Array.from(binario, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

function aNumero(valor: unknown): number | null {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null;
  if (typeof valor === 'string' && valor.trim() !== '') {
    const numero = Number(valor);
    return Number.isFinite(numero) ? numero : null;
  }
  return null;
}

function leerRoles(valor: unknown): RolSesion[] {
  if (!Array.isArray(valor)) return [];
  const roles: RolSesion[] = [];
  for (const item of valor) {
    if (typeof item !== 'object' || item === null) continue;
    const { personaRolId, rol } = item as Record<string, unknown>;
    if (typeof personaRolId === 'number' && esRolConocido(rol)) {
      roles.push({ personaRolId, rol });
    }
  }
  return roles;
}

/** Devuelve la sesión que describe el token, o `null` si no es una sesión válida. No verifica la firma. */
export function decodificarJwt(token: string): Sesion | null {
  try {
    const partes = token.split('.');
    if (partes.length !== 3) return null;

    const payload: unknown = JSON.parse(decodificarBase64Url(partes[1]));
    if (typeof payload !== 'object' || payload === null) return null;
    const claims = payload as Record<string, unknown>;

    const personaId = aNumero(claims['sub']);
    const exp = aNumero(claims['exp']);
    const roles = leerRoles(claims['roles']);
    if (personaId === null || exp === null || roles.length === 0) return null;

    return {
      token,
      personaId,
      usuario: typeof claims['usuario'] === 'string' ? claims['usuario'] : '',
      expiraEn: exp * 1000,
      roles,
    };
  } catch {
    return null;
  }
}
