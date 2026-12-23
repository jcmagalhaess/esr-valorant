import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { I18nService } from '../../../../core/i18n/i18n.service';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { AgentAvatarComponent } from '../../../../shared/components/agent-avatar/agent-avatar.component';
import { AvatarComponent } from '../../../../shared/components/avatar/avatar.component';
import { teamLogo } from '../../../../shared/configs/assets.config';
import {
  formatDecimal,
  formatInteger,
  formatPercent,
  formatSigned,
} from '../../../../shared/utils/format-number';
import { byRating, IScoreboardRow, killDifference } from '../../models/match-detail.model';
import { ITeam } from '../../models/match.model';

/**
 * Scoreboard de um time, no vocabulário do HLTV.
 *
 * `<table>` de verdade, e não uma grade de `<div>`: são cinco linhas × cinco
 * colunas de dados tabulares, e é a tabela que dá navegação por célula no
 * leitor de tela e o anúncio do cabeçalho junto com o valor — "Rating, 1.24" em
 * vez de um número solto. `scope` nas duas direções é o que liga os dois.
 *
 * **Isto é spoiler.** Uma tabela de abates entrega o resultado tão bem quanto o
 * placar, então quem monta a tela decide se instancia este componente; ele não
 * conhece o modo Sem Spoilers, pela mesma razão do `app-match-maps`.
 */
@Component({
  selector: 'app-match-scoreboard',
  standalone: true,
  imports: [AvatarComponent, AgentAvatarComponent],
  templateUrl: './match-scoreboard.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './match-scoreboard.component.scss',
})
export class MatchScoreboardComponent {
  private readonly _shell = inject(ShellStateService);
  private readonly _i18n = inject(I18nService);

  public readonly t = this._i18n.t;

  public readonly team = input.required<ITeam>();

  public readonly rows = input.required<readonly IScoreboardRow[]>();

  public readonly logo = computed(() => teamLogo(this.team().logo));

  /**
   * Nome do contêiner de rolagem da tabela.
   *
   * Nomeia o **time**, porque o Match Center monta dois scoreboards lado a
   * lado: dois grupos focáveis chamados "Scoreboard" deixariam quem navega por
   * teclado sem saber em qual dos dois entrou.
   */
  public readonly scrollLabel = computed(() =>
    this.t('match.scoreboard.scrollAria', { team: this.team().name })
  );

  /** Ordem do HLTV: quem decidiu a partida no topo, não quem veio primeiro no roster. */
  public readonly sorted = computed(() => byRating(this.rows()));

  public difference(row: IScoreboardRow): number {
    return killDifference(row);
  }

  /**
   * `+5` precisa do sinal; `-3` já vem com o dele, e `0` não leva nenhum.
   *
   * `signDisplay: 'exceptZero'` do `Intl` no lugar do `diff > 0 ? '+' : ''`:
   * o sinal de menos tipográfico e o de mais são do idioma, e em alguns deles
   * não são os do teclado.
   */
  public differenceLabel(row: IScoreboardRow): string {
    return formatSigned(killDifference(row), this._i18n.intlLocale());
  }

  public kd(row: IScoreboardRow): string {
    const locale = this._i18n.intlLocale();

    return `${ formatInteger(row.kills, locale) }-${ formatInteger(row.deaths, locale) }`;
  }

  public adr(row: IScoreboardRow): string {
    return formatInteger(row.adr, this._i18n.intlLocale());
  }

  public kast(row: IScoreboardRow): string {
    return formatPercent(row.kast, this._i18n.intlLocale());
  }

  public rating(row: IScoreboardRow): string {
    return formatDecimal(row.rating, this._i18n.intlLocale());
  }

  /**
   * Só o `id` sobe para o shell — mesma regra da composição: o scoreboard
   * conhece o recorte de uma partida, não o perfil inteiro do jogador.
   */
  public openPlayer(row: IScoreboardRow): void {
    this._shell.openPlayerProfile(row.playerId);
  }

  public openTeam(): void {
    this._shell.openTeamProfile(this.team().id);
  }
}
