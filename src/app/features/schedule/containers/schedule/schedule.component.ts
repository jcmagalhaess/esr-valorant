import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ScheduleCardLiveNowComponent } from '../../components/schedule-card-live-now/schedule-card-live-now.component';
import { ScheduleMatchesComponent } from '../../components/schedule-matches/schedule-matches.component';
import { ScheduleMenuEventsComponent } from '../../components/schedule-menu-events/schedule-menu-events.component';
import { ScheduleMenuRegionComponent } from '../../components/schedule-menu-region/schedule-menu-region.component';

@Component({
  selector: 'app-schedule',
  standalone: true,
  imports: [
    ScheduleCardLiveNowComponent,
    ScheduleMenuRegionComponent,
    ScheduleMenuEventsComponent,
    ScheduleMatchesComponent,
  ],
  templateUrl: './schedule.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './schedule.component.scss'
})
export class ScheduleComponent {}
