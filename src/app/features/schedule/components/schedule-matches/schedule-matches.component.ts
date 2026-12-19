import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { MENU_SCHEDULE } from '../../../../shared/configs/menu.config';
import { IMenu } from '../../../../shared/interfaces/menu.interface';
import { REGION_FILTERS, REGION_LABELS, RegionFilter } from '../../models/match.model';

/**
 * Grade de partidas: abas por estado, filtro por região, Sem Spoilers e a
 * lista no outlet.
 *
 * A barra de ferramentas vive aqui, e não em `ViewMatchesComponent`, porque
 * esta fica montada enquanto as abas trocam — o filtro de região não pisca a
 * cada clique.
 */
@Component({
  selector: 'app-schedule-matches',
  standalone: true,
  imports: [RouterLink, RouterOutlet, RouterLinkActive],
  templateUrl: './schedule-matches.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './schedule-matches.component.scss'
})
export class ScheduleMatchesComponent {
  private readonly _shell = inject(ShellStateService);

  public readonly navLinks: IMenu[] = MENU_SCHEDULE;

  public readonly regions = REGION_FILTERS;
  public readonly regionLabels = REGION_LABELS;
  public readonly region = this._shell.region;
  public readonly spoilerFree = this._shell.spoilerFree;

  public isRegion(region: RegionFilter): boolean {
    return this.region() === region;
  }

  public selectRegion(region: string): void {
    this._shell.setRegion(region);
  }

  public toggleSpoilers(): void {
    this._shell.toggleSpoilerFree();
  }
}
