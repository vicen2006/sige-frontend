import { forkJoin, map, Observable, of, switchMap } from 'rxjs';
import { AsignacionConNombre, PeriodoAcademico } from '../../core/academico/academico.models';
import { AcademicoService } from '../../core/academico/academico.service';
import { cursosPorRol } from '../anotaciones/cursos-por-rol';
import { asignacionesConNombre } from './asignaciones-con-nombre';

/** Años escolares abiertos (el más reciente primero) y las asignaciones que el docente puede elegir en ellos. */
export interface OfertaAsignaciones {
  periodos: PeriodoAcademico[];
  asignaciones: AsignacionConNombre[];
}

/**
 * Pide periodos ABIERTO y, por cada uno, sus cursos; más niveles, asignaturas y las asignaciones del docente.
 * Sin periodos abiertos no pide nada más.
 */
export function cargarOfertaAsignaciones(
  academico: AcademicoService,
  docentePersonaRolId: number,
): Observable<OfertaAsignaciones> {
  return academico.periodos('ABIERTO').pipe(
    switchMap((periodos) => {
      if (periodos.length === 0) return of<OfertaAsignaciones>({ periodos: [], asignaciones: [] });

      return forkJoin({
        cursos: forkJoin(periodos.map((p) => academico.cursos(p.id))).pipe(map((listas) => listas.flat())),
        niveles: academico.nivelesEducativos(),
        asignaciones: academico.asignacionesDocente(docentePersonaRolId),
        asignaturas: academico.asignaturas(),
      }).pipe(
        map(({ cursos, niveles, asignaciones, asignaturas }) => ({
          periodos: [...periodos].sort((a, b) => b.fechaInicio.localeCompare(a.fechaInicio)),
          asignaciones: asignacionesConNombre(
            asignaciones,
            cursosPorRol('DOCENTE', cursos, niveles, asignaciones),
            asignaturas,
          ),
        })),
      );
    }),
  );
}
