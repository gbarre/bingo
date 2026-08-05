import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'Bingo des voitures',
    loadComponent: () => import('./pages/accueil/accueil').then((m) => m.Accueil),
  },
  {
    path: 'g/:graine',
    title: 'Ma grille — Bingo des voitures',
    loadComponent: () => import('./pages/grille/grille').then((m) => m.Grille),
  },
  { path: '**', redirectTo: '' },
];
