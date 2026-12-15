const CLAVE_SESION = 'sige:sesion:v1';
const CLAVE_ROL_ACTIVO = 'sige:rol-activo:v1';

export function leerToken(): string | null {
  try {
    return localStorage.getItem(CLAVE_SESION);
  } catch {
    return null;
  }
}

export function guardarToken(token: string): void {
  try {
    localStorage.setItem(CLAVE_SESION, token);
  } catch {
    // Sin almacenamiento la sesión vive solo en memoria.
  }
}

export function leerRolActivo(): number | null {
  try {
    const valor = localStorage.getItem(CLAVE_ROL_ACTIVO);
    if (valor === null || valor.trim() === '') return null;
    const personaRolId = Number(valor);
    return Number.isInteger(personaRolId) ? personaRolId : null;
  } catch {
    return null;
  }
}

export function guardarRolActivo(personaRolId: number): void {
  try {
    localStorage.setItem(CLAVE_ROL_ACTIVO, String(personaRolId));
  } catch {
    // Sin almacenamiento el rol activo vive solo en memoria.
  }
}

export function borrarSesion(): void {
  try {
    localStorage.removeItem(CLAVE_SESION);
    localStorage.removeItem(CLAVE_ROL_ACTIVO);
  } catch {
    // Nada que borrar si el almacenamiento no está disponible.
  }
}
