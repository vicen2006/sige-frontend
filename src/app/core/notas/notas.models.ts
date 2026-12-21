// Refleja EvaluacionResponse de docs/api-contrato.md
export interface Evaluacion {
  id: number;
  asignacionDocenteId: number;
  subperiodoAcademicoId: number;
  nombre: string;
  fecha: string; // AAAA-MM-DD
  ponderacion: number; // entero 1–100
}

// Refleja CrearEvaluacionRequest (sin actor)
export interface CrearEvaluacionRequest {
  asignacionDocenteId: number;
  subperiodoAcademicoId: number;
  nombre: string;
  fecha: string;
  ponderacion: number;
}

export interface FiltroEvaluaciones {
  asignacionDocenteId: number;
  subperiodoAcademicoId: number;
}

export const MAX_NOMBRE_EVALUACION = 150; // VARCHAR(150) NOT NULL en el backend
export const PONDERACION_MIN = 1;
export const PONDERACION_MAX = 100;
