import { Routes } from '@angular/router';
import { elegirRolGuard, invitadoGuard } from './core/auth/guards';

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
];
