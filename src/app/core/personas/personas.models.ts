export interface NombrePersona {
  personaId: number;
  nombres: string;
  apellidos: string;
  nombreCompleto: string;   // "María José de la Fuente Rojas"
  nombreLista: string;      // "de la Fuente Rojas, María José" (para tablas y orden)
}

/** `GET /identidad/personas/{id}`. Los datos personales solo llegan a ciertos roles: se tratan como opcionales. */
export interface PersonaRespuesta {
  id: number;
  nombres: string;
  apellidos: string;
  usuario: string;
  rutDocumentoIdentidad?: string;
  fechaNacimiento?: string;
  email?: string;
  telefono?: string;
}

/** `GET /identidad/persona-roles/{id}` */
export interface PersonaRolRespuesta {
  id: number;
  personaId: number;
  nombreRol: string;
  estado: string;
  fechaInicio: string;
  fechaTermino: string;
}

/** `GET /estudiantes/estudiantes/{id}` */
export interface EstudianteRespuesta {
  id: number;
  personaRolId: number;
}

// Copia solo los nombres: RUT, fecha de nacimiento, correo y teléfono se descartan aquí.
export function crearNombrePersona(p: { id: number; nombres: string; apellidos: string }): NombrePersona {
  return {
    personaId: p.id,
    nombres: p.nombres,
    apellidos: p.apellidos,
    nombreCompleto: `${p.nombres} ${p.apellidos}`,
    nombreLista: `${p.apellidos}, ${p.nombres}`,
  };
}
