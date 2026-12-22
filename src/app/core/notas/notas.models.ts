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

// Refleja CalificacionResponse de docs/api-contrato.md
export interface Calificacion {
  id: number;
  evaluacionId: number;
  estudianteId: number;
  resultado: number;
}

// Refleja CrearCalificacionRequest (sin actor)
export interface CrearCalificacionRequest {
  evaluacionId: number;
  estudianteId: number;
  resultado: number;
}

// Refleja ModificarCalificacionRequest (sin actor)
export interface ModificarCalificacionRequest {
  resultado: number;
}

export const NOTA_MIN = 1.0;
export const NOTA_MAX = 7.0;
export const NOTA_DECIMALES = 1; // DECIMAL(2,1) en la migración V1 de ms-evaluaciones-notas
export const NOTA_APROBACION = 4.0; // bajo este valor se marca en rojo de alerta
