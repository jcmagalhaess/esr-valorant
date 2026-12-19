import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ScheduleMatchesComponent } from '../../components/schedule-matches/schedule-matches.component';

/**
 * Área de partidas da agenda: abas e outlet, sem coluna lateral.
 *
 * O menu lateral que vivia aqui (`schedule-card-live-now`,
 * `schedule-menu-region`, `schedule-menu-events`) saiu quando o shell ganhou
 * sidebar própria — os dois juntos davam três colunas. Os componentes seguem
 * no repositório, sem uso, até os filtros de região e evento voltarem como
 * parte das Leagues.
 */
@Component({
  selector: 'app-schedule',
  standalone: true,
  imports: [ScheduleMatchesComponent],
  templateUrl: './schedule.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './schedule.component.scss'
})
export class ScheduleComponent {}
