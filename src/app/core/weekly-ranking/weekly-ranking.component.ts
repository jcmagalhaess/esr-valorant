import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { AgentAvatarComponent } from '../../shared/components/agent-avatar/agent-avatar.component';
import { teamLogo } from '../../shared/configs/assets.config';
import { IRankedPlayer } from '../../shared/models/player.model';
import { formatDecimal, formatInteger } from '../../shared/utils/format-number';
import { CatalogService } from '../data/catalog.service';
import { I18nService } from '../i18n/i18n.service';
import { ShellStateService } from '../state/shell-state.service';

/**
 * Ranking semanal: o #1 em card de destaque, do #2 ao #5 em lista compacta.
 *
 * Prefixo `val-` porque o Host tem um `app-weekly-ranking` com o mesmo nome e
 * dados genéricos. Este é o de Valorant — agente, rating e ACS.
 *
 * A lista vem do `CatalogService`, e não de um fixture importado aqui: é a
 * mesma origem que o modal do jogador consulta ao ser aberto por um clique
 * nesta lista, e foi a falta disso que deixou o pódio e o perfil mostrarem
 * ratings diferentes para a mesma pessoa.
 */
@Component({
  selector: 'val-weekly-ranking',
  standalone: true,
  imports: [AgentAvatarComponent],
  templateUrl: './weekly-ranking.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './weekly-ranking.component.scss',
})
export class WeeklyRankingComponent {
  private readonly _shell = inject(ShellStateService);
  private readonly _catalog = inject(CatalogService);
  private readonly _i18n = inject(I18nService);

  public readonly t = this._i18n.t;

  private readonly _players: readonly IRankedPlayer[] = this._catalog.ranking();

  public readonly leader = computed<IRankedPlayer | undefined>(() => this._players[0]);

  public readonly rest = computed<readonly IRankedPlayer[]>(() => this._players.slice(1, 5));

  /** `TOP 5` no cabeçalho sai da lista, e não de um 5 digitado no template. */
  public readonly size = computed(() => this._players.length);

  public readonly teamLogo = teamLogo;

  /**
   * `1,31` em pt-BR e es, `1.31` em en.
   *
   * Era `player.rating.toFixed(2)` direto no template: ponto decimal em todos
   * os idiomas, e o template escolhendo casa decimal.
   */
  public rating(player: IRankedPlayer): string {
    return formatDecimal(player.rating, this._i18n.intlLocale());
  }

  public acs(player: IRankedPlayer): string {
    return formatInteger(player.acs, this._i18n.intlLocale());
  }

  public open(player: IRankedPlayer): void {
    this._shell.openPlayerProfile(player.id);
  }
}
