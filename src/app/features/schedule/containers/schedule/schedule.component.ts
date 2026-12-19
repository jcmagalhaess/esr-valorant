import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ScheduleMatchesComponent } from '../../components/schedule-matches/schedule-matches.component';
import { TransfersCarouselComponent } from '../../components/transfers-carousel/transfers-carousel.component';

/**
 * A aba Schedule: Mercado & Transferências em cima, grade de partidas embaixo.
 *
 * As duas seções não dividem coluna — a esquerda já é da sidebar do shell.
 */
@Component({
  selector: 'app-schedule',
  standalone: true,
  imports: [TransfersCarouselComponent, ScheduleMatchesComponent],
  templateUrl: './schedule.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './schedule.component.scss'
})
export class ScheduleComponent {}
