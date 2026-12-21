export type EstadoPeriodo = 'ABIERTO' | 'CERRADO';
export type EstadoMatricula = 'ACTIVA' | 'RETIRADA' | 'FINALIZADA';
export type EstadoVigencia = 'VIGENTE' | 'NO_VIGENTE';

// Refleja PeriodoAcademicoResponse de docs/api-contrato.md
export interface PeriodoAcademico {
  id: number;
  nombreAnio: string;
  fechaInicio: string; // AAAA-MM-DD
  fechaTermino: string;
  estado: EstadoPeriodo;
}

// Refleja CursoResponse
export interface Curso {
  id: number;
  nivelEducativoId: number;
  periodoAcademicoId: number;
  paralelo: string;
  profesorJefePersonaRolId: number;
}

// Refleja NivelEducativoResponse
export interface NivelEducativo {
  id: number;
  nombre: string;
}

// Refleja MatriculaResponse
export interface Matricula {
  id: number;
  estudianteId: number;
  cursoId: number;
  estado: EstadoMatricula;
  motivo: string | null; // solo al retirar o cambiar de curso
  fechaInicioVigencia: string;
  fechaTerminoVigencia: string | null; // nula mientras la matrícula sigue vigente
}

// Refleja AsignacionDocenteResponse
export interface AsignacionDocente {
  id: number;
  docentePersonaRolId: number;
  asignaturaId: number;
  cursoId: number;
  fechaInicioVigencia: string;
  fechaTerminoVigencia: string | null; // nula mientras está VIGENTE
  estado: EstadoVigencia;
}

// Refleja AsignaturaResponse
export interface Asignatura {
  id: number;
  nombre: string;
}

// Refleja SubperiodoAcademicoResponse
export interface SubperiodoAcademico {
  id: number;
  periodoAcademicoId: number;
  nombre: string;
  fechaInicio: string; // AAAA-MM-DD
  fechaTermino: string; // AAAA-MM-DD
  estado: EstadoPeriodo;
}

// Para mostrar: "1° Medio A" = `${nivel.nombre} ${curso.paralelo}`
export interface CursoConNombre {
  id: number;
  nombre: string;
  periodoAcademicoId: number;
}

// Para mostrar: "Matemática · 1° Medio A"
export interface AsignacionConNombre {
  id: number; // asignacionDocenteId
  nombre: string;
  cursoId: number;
  periodoAcademicoId: number;
}
