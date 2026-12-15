import { ChangeDetectionStrategy, Component } from '@angular/core';
import { teamLogo } from '../../../../shared/configs/assets.config';
import { LIVE_MATCH } from '../../data/schedule.fixture';

@Component({
  selector: 'app-schedule-card-live-now',
  standalone: true,
  imports: [],
  templateUrl: './schedule-card-live-now.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './schedule-card-live-now.component.scss'
})
export class ScheduleCardLiveNowComponent {
  // Deriva da mesma lista da agenda, em vez de repetir a partida ao vivo aqui:
  // sem isso o card e a tabela podem divergir.
  public readonly liveMatch = LIVE_MATCH;
  public readonly teamLogo = teamLogo;
}
