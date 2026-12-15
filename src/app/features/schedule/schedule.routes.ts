import { Routes } from '@angular/router';
import { ScheduleComponent } from './containers/schedule/schedule.component';

// As quatro abas carregam o mesmo scoreboard por enquanto: a distinção entre
// elas depende de um filtro por estado da partida que ainda não existe.
const scoreboard = () =>
  import('./containers/schedule-scoreboard/schedule-scoreboard.component')
    .then((m) => m.ScheduleScoreboardComponent);

export const routes: Routes = [
  {
    path: '',
    component: ScheduleComponent,
    children: [
      { path: '', redirectTo: 'all', pathMatch: 'full' },
      { path: 'all', loadComponent: scoreboard },
      { path: 'completed', loadComponent: scoreboard },
      { path: 'ongoing', loadComponent: scoreboard },
      { path: 'upcoming', loadComponent: scoreboard },
    ],
  },
];
