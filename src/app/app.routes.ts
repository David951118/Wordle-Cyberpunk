import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: '/game/1', pathMatch: 'full' },
  {
    path: 'game/:id',
    loadComponent: () => import('./game/game.component').then((m) => m.GameComponent),
  },
  {
    path: 'how-to-play',
    loadComponent: () =>
      import('./how-to-play/how-to-play.component').then((m) => m.HowToPlayComponent),
  },
  { path: '**', redirectTo: '/game/1' },
];
