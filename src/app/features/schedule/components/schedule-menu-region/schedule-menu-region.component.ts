import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UpperCasePipe } from '@angular/common';
import { REGIONS } from '../../data/schedule.fixture';

@Component({
  selector: 'app-schedule-menu-region',
  standalone: true,
  imports: [UpperCasePipe],
  templateUrl: './schedule-menu-region.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './schedule-menu-region.component.scss'
})
export class ScheduleMenuRegionComponent {
  public readonly regions = REGIONS;
}
