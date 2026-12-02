import { Routes } from '@angular/router';
import { invitadoGuard } from './core/auth/guards';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  {
    path: 'login',
    canActivate: [invitadoGuard],
    title: 'Ingresar · SIGE Escolar',
    loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
  },
];
