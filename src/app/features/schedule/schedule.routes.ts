import { Routes } from '@angular/router';
import { ScheduleComponent } from './containers/schedule/schedule.component';

export const routes: Routes = [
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
