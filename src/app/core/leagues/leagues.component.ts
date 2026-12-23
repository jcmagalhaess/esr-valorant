import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ILeague, LEAGUES } from '../../shared/models/league.model';
import { I18nService } from '../i18n/i18n.service';
import { ShellStateService } from '../state/shell-state.service';

/** Filtros de liga. Prefixo `val-` pelo mesmo motivo de `val-play-now`. */
@Component({
  selector: 'val-leagues',
  standalone: true,
  imports: [],
  templateUrl: './leagues.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './leagues.component.scss',
})
export class LeaguesComponent {
  private readonly _shell = inject(ShellStateService);

  public readonly t = inject(I18nService).t;

  /**
   * Nome de liga e região da liga são **dado**, e não dicionário (regra 10):
   * `VCT Americas` e `Masters` são nomes próprios e se escrevem igual nos três
   * idiomas. O que traduz aqui é só o título da seção.
   */
  public readonly leagues: readonly ILeague[] = LEAGUES;

  public readonly active = this._shell.leagues;

  public isActive(id: string): boolean {
    return this.active().includes(id);
  }

  public toggle(id: string): void {
    this._shell.toggleLeague(id);
  }
}
