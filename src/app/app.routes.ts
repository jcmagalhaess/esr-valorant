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
        // Só as séries ao vivo, a primeira já aberta. A tela reusa o card da
        // agenda — ver `LivePlayComponent`.
        path: 'live',
        loadComponent: () =>
          import('./features/live/containers/live-play/live-play.component')
            .then(m => m.LivePlayComponent),
      },
      {
        path: 'stats',
        loadComponent: () =>
          import('./features/statistics/containers/statistics/statistics.component')
            .then(m => m.StatisticsComponent),
      },
      {
        path: 'ranking',
        loadComponent: () =>
          import('./features/ranking/containers/ranking/ranking.component')
            .then(m => m.RankingComponent),
      },
      {
        // A lista de torneios. **Mesmo segmento do detalhe, de propósito**: é
        // o que mantém a aba Eventos marcada enquanto se navega dentro de um
        // torneio, porque `routerLinkActive` sem `exact` casa o prefixo. Com
        // `events` para a lista, abrir um torneio apagaria a aba de onde a
        // pessoa veio.
        path: 'event',
        loadComponent: () =>
          import('./features/events/containers/events/events.component')
            .then(m => m.EventsComponent),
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
