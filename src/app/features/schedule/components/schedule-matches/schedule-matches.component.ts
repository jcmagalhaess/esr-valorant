import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MENU_SCHEDULE } from '../../../../shared/configs/menu.config';
import { IMenu } from '../../../../shared/interfaces/menu.interface';

@Component({
  selector: 'app-schedule-matches',
  standalone: true,
  imports: [RouterLink, RouterOutlet, RouterLinkActive],
  templateUrl: './schedule-matches.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './schedule-matches.component.scss'
})
export class ScheduleMatchesComponent {
  public readonly navLinks: IMenu[] = MENU_SCHEDULE;
}
