import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'auth/callback',
    loadComponent: () => import('./auth/callback').then((module) => module.Callback),
  },
  {
    path: 'cadastro',
    loadComponent: () => import('./register/register').then((module) => module.Register),
  },
  {
    path: 'perfil',
    loadComponent: () => import('./profile/profile').then((module) => module.Profile),
  },
];
