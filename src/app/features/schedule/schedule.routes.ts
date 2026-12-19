import { Routes } from '@angular/router';
import { ScheduleComponent } from './containers/schedule/schedule.component';

export const routes: Routes = [
  {
    // Antes de `''`: a rota vazia tem `:filter` entre os filhos, e `match`
    // casaria com ele deixando o `:id` sem rota. Ordem aqui é comportamento,
    // não estilo.
    //
    // O Match Center fica fora de `ScheduleComponent` de propósito — é uma
    // tela cheia, e não mais um bloco abaixo do carrossel de transferências.
    path: 'match/:id',
    loadComponent: () =>
      import('./containers/match-center/match-center.component')
        .then((m) => m.MatchCenterComponent),
  },
  {
    path: '',
    component: ScheduleComponent,
    children: [
      { path: '', redirectTo: 'all', pathMatch: 'full' },
      {
        // Uma rota só para as quatro abas: o valor vira o filtro por estado
        // da partida. Um `:filter` desconhecido cai em "todas" em vez de 404.
        path: ':filter',
        loadComponent: () =>
          import('./containers/view-matches/view-matches.component')
            .then((m) => m.ViewMatchesComponent),
      },
    ],
  },
];
