import { ChangeDetectionStrategy, Component } from '@angular/core';
import { eventLogo } from '../../../../shared/configs/assets.config';
import { EVENTS } from '../../data/schedule.fixture';

@Component({
  selector: 'app-schedule-menu-events',
  standalone: true,
  imports: [],
  templateUrl: './schedule-menu-events.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './schedule-menu-events.component.scss'
})
export class ScheduleMenuEventsComponent {
  public readonly events = EVENTS;
  public readonly eventLogo = eventLogo;
}
