import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { agentAvatar, teamLogo } from '../../shared/configs/assets.config';
import { IRankedPlayer } from '../../shared/models/player.model';
import { CatalogService } from '../data/catalog.service';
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
  imports: [],
  templateUrl: './weekly-ranking.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './weekly-ranking.component.scss',
})
export class WeeklyRankingComponent {
  private readonly _shell = inject(ShellStateService);
  private readonly _catalog = inject(CatalogService);

  /**
   * Ids cujo retrato falhou. Trocar o `<img>` por iniciais é melhor que deixar
   * o ícone de imagem quebrada: o slot mantém o mesmo tamanho e a lista não
   * muda de altura. O retrato vem da CDN oficial, então falha por rede, por
   * CSP do Host ou por agente fora da tabela de `agentAvatar()`.
   */
  private readonly _brokenAvatars = signal<ReadonlySet<string>>(new Set());

  private readonly _players: readonly IRankedPlayer[] = this._catalog.ranking();

  public readonly leader = computed<IRankedPlayer | undefined>(() => this._players[0]);

  public readonly rest = computed<readonly IRankedPlayer[]>(() => this._players.slice(1, 5));

  /** `TOP 5` no cabeçalho sai da lista, e não de um 5 digitado no template. */
  public readonly size = computed(() => this._players.length);

  public readonly teamLogo = teamLogo;

  public avatar(player: IRankedPlayer): string {
    return this._brokenAvatars().has(player.id) ? '' : agentAvatar(player.agentAvatar);
  }

  /** Duas letras bastam para distinguir os cinco do ranking. */
  public initials(player: IRankedPlayer): string {
    return player.nickname.slice(0, 2).toUpperCase();
  }

  public onAvatarError(player: IRankedPlayer): void {
    this._brokenAvatars.update((current) => new Set(current).add(player.id));
  }

  public open(player: IRankedPlayer): void {
    this._shell.openPlayerProfile(player.id);
  }
}
