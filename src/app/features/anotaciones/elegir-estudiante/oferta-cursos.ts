import { forkJoin, map, Observable, of, switchMap } from 'rxjs';
import { AsignacionDocente, CursoConNombre, PeriodoAcademico } from '../../../core/academico/academico.models';
import { AcademicoService } from '../../../core/academico/academico.service';
import { RolSesion } from '../../../core/auth/auth.models';
import { cursosPorRol } from '../cursos-por-rol';

/** Años escolares abiertos (el más reciente primero) y los cursos que el rol puede elegir en ellos. */
export interface OfertaCursos {
  periodos: PeriodoAcademico[];
  cursos: CursoConNombre[];
}

/**
 * Pide periodos ABIERTO y, por cada uno, sus cursos; más niveles y, para DOCENTE, sus asignaciones.
 * Sin periodos abiertos no pide nada más.
 */
export function cargarOfertaCursos(academico: AcademicoService, rol: RolSesion): Observable<OfertaCursos> {
  return academico.periodos('ABIERTO').pipe(
    switchMap((periodos) => {
      if (periodos.length === 0) return of<OfertaCursos>({ periodos: [], cursos: [] });

      const asignaciones: Observable<AsignacionDocente[]> =
        rol.rol === 'DOCENTE' ? academico.asignacionesDocente(rol.personaRolId) : of([]);

      return forkJoin({
        cursos: forkJoin(periodos.map((p) => academico.cursos(p.id))).pipe(map((listas) => listas.flat())),
        niveles: academico.nivelesEducativos(),
        asignaciones,
      }).pipe(
        map(({ cursos, niveles, asignaciones }) => ({
          periodos: [...periodos].sort((a, b) => b.fechaInicio.localeCompare(a.fechaInicio)),
          cursos: cursosPorRol(rol.rol, cursos, niveles, asignaciones),
        })),
      );
    }),
  );
}
