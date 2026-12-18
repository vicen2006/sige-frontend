export type EstadoAnotacion = 'VIGENTE' | 'ANULADA';
export type CategoriaAnotacion = 'POSITIVA' | 'NEGATIVA' | 'ACADEMICA';
export type GravedadAnotacion = 'LEVE' | 'GRAVE' | 'GRAVISIMA';

// Refleja AnotacionResponse de docs/api-contrato.md
export interface Anotacion {
  id: number;
  estudianteId: number;
  autorPersonaRolId: number;
  categoria: CategoriaAnotacion;
  gravedad: GravedadAnotacion | null; // el contrato no la marca nula, pero solo aplica a NEGATIVA
  descripcion: string;
  fechaCreacion: string; // fecha-hora ISO sin zona
  estado: EstadoAnotacion;
  motivoAnulacion: string | null; // solo en ANULADA
}

export interface FiltrosAnotaciones {
  estado: EstadoAnotacion | 'TODAS';
  categoria: CategoriaAnotacion | null;
  gravedad: GravedadAnotacion | null;
  estudianteId: number | null;
  desde: string | null; // AAAA-MM-DD
  hasta: string | null;
}
