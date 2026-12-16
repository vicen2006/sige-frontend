export interface NombrePersona {
  personaId: number;
  nombres: string;
  apellidos: string;
  nombreCompleto: string;   // "María José de la Fuente Rojas"
  nombreLista: string;      // "de la Fuente Rojas, María José" (para tablas y orden)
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
