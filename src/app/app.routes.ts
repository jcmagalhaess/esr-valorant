import { Routes } from '@angular/router';
import { LayoutComponent } from './core/layout/layout.component';

/**
 * O expose `./Valorant`. O Host importa este módulo e monta `routes` sob o
 * segmento do jogo — por isso nenhuma rota aqui começa com `/`.
 *
 * O layout é a rota pai de tudo: a sidebar e a barra de filtros ficam de pé
 * enquanto o outlet troca de tela.
 */
export const routes: Routes = [
  {
    path: '',
    component: LayoutComponent,
    children: [
      { path: '', redirectTo: 'schedule', pathMatch: 'full' },
      {
        path: 'schedule',
        loadChildren: () => import('./features/schedule/schedule.routes').then(m => m.routes),
      },
      {
        path: 'ranking',
        loadComponent: () =>
          import('./features/ranking/containers/ranking/ranking.component')
            .then(m => m.RankingComponent),
      },
      {
        // Torneio é tela cheia, e não modal como jogador e time: o chaveamento
        // é largo por natureza e ficaria espremido numa camada de 60rem.
        path: 'event/:id',
        loadComponent: () =>
          import('./features/event/containers/event-detail/event-detail.component')
            .then(m => m.EventDetailComponent),
      },
      {
        path: 'compare',
        loadComponent: () =>
          import('./features/compare/containers/compare/compare.component')
            .then(m => m.CompareComponent),
      },
    ],
  },
];
