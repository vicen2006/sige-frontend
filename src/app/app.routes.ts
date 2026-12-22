import { Route, Routes } from '@angular/router';
import { Rol } from './core/auth/auth.models';
import { elegirRolGuard, invitadoGuard, rolGuard, sesionGuard } from './core/auth/navegacion/guards';
import { ORDEN_ROLES } from './core/auth/roles-ui';
import { INICIO_POR_ROL } from './core/auth/navegacion/rutas';
import { salidaSinGuardarGuard } from './core/navegacion/salida-sin-guardar.guard';

/** Portada de un rol: `/directivo`, `/docente`, etc. Solo entra ese rol. */
function portada(rol: Rol): Route {
  return {
    path: INICIO_POR_ROL[rol].slice(1),
    canActivate: [rolGuard(rol)],
    title: 'Inicio · SIGE Escolar',
    loadComponent: () => import('./features/inicio/portada-rol/portada-rol').then((m) => m.PortadaRol),
  };
}

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  {
    path: 'login',
    canActivate: [invitadoGuard],
    title: 'Ingresar · SIGE Escolar',
    loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
  },
  {
    path: 'elegir-rol',
    canActivate: [elegirRolGuard],
    title: 'Elegir rol · SIGE Escolar',
    loadComponent: () => import('./features/auth/elegir-rol/elegir-rol').then((m) => m.ElegirRol),
  },
  {
    path: '',
    canActivate: [sesionGuard],
    loadComponent: () => import('./core/layout/shell/shell').then((m) => m.Shell),
    children: [
      ...ORDEN_ROLES.map(portada),
      // Sin `rolGuard`: las notificaciones son de la persona, con cualquier rol activo.
      {
        path: 'notificaciones',
        title: 'Notificaciones · SIGE Escolar',
        loadComponent: () =>
          import('./features/notificaciones/pagina-notificaciones/pagina-notificaciones').then(
            (m) => m.PaginaNotificaciones,
          ),
      },
      {
        path: 'anotaciones',
        canActivate: [rolGuard('INSPECTOR', 'DIRECTIVO')],
        title: 'Anotaciones · SIGE Escolar',
        loadComponent: () =>
          import('./features/anotaciones/bandeja-anotaciones/bandeja-anotaciones').then((m) => m.BandejaAnotaciones),
      },
      {
        path: 'anotaciones/estudiantes',
        canActivate: [rolGuard('DOCENTE', 'INSPECTOR')],
        title: 'Historial de anotaciones · SIGE Escolar',
        loadComponent: () =>
          import('./features/anotaciones/historial-estudiante/historial-estudiante').then(
            (m) => m.HistorialEstudiante,
          ),
      },
      {
        path: 'anotaciones/nueva',
        canActivate: [rolGuard('DOCENTE', 'INSPECTOR')],
        canDeactivate: [salidaSinGuardarGuard],
        title: 'Nueva anotación · SIGE Escolar',
        loadComponent: () =>
          import('./features/anotaciones/nueva-anotacion/nueva-anotacion').then((m) => m.NuevaAnotacion),
      },
      {
        path: 'evaluaciones',
        canActivate: [rolGuard('DOCENTE')],
        title: 'Evaluaciones · SIGE Escolar',
        loadComponent: () =>
          import('./features/evaluaciones/lista-evaluaciones/lista-evaluaciones').then((m) => m.ListaEvaluaciones),
      },
      {
        path: 'evaluaciones/nueva',
        canActivate: [rolGuard('DOCENTE')],
        canDeactivate: [salidaSinGuardarGuard],
        title: 'Nueva evaluación · SIGE Escolar',
        loadComponent: () =>
          import('./features/evaluaciones/nueva-evaluacion/nueva-evaluacion').then((m) => m.NuevaEvaluacion),
      },
      {
        path: 'evaluaciones/:evaluacionId/calificaciones',
        canActivate: [rolGuard('DOCENTE')],
        canDeactivate: [salidaSinGuardarGuard],
        title: 'Calificaciones · SIGE Escolar',
        loadComponent: () =>
          import('./features/evaluaciones/calificaciones/calificaciones-evaluacion').then(
            (m) => m.CalificacionesEvaluacion,
          ),
      },
      {
        path: 'sin-permiso',
        title: 'Sin permiso · SIGE Escolar',
        loadComponent: () => import('./features/sistema/sin-permiso/sin-permiso').then((m) => m.SinPermiso),
      },
      // Al final: cualquier dirección desconocida. Sin sesión, `sesionGuard` la manda antes a /login con retorno.
      {
        path: '**',
        title: 'Página no encontrada · SIGE Escolar',
        loadComponent: () => import('./features/sistema/no-encontrado/no-encontrado').then((m) => m.NoEncontrado),
      },
    ],
  },
];
