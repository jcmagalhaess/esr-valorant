import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { AvatarComponent } from '../../../../shared/components/avatar/avatar.component';
import { agentAvatar, teamLogo } from '../../../../shared/configs/assets.config';
import { IMatchPlayer, ITeam } from '../../models/match.model';

/**
 * Composição de um time: cinco retratos de agente, com o agente e o nick sob
 * cada um.
 *
 * Compartilhado entre o accordion do card e o Match Center — a mesma tira
 * aparece nos dois, e uma segunda cópia divergiria na primeira mudança.
 *
 * K/D e ACS **não** moram aqui. Dez linhas de números abertas de uma vez
 * competiam com o placar da própria partida; quem decidiu o jogo aparece nos
 * Destaques, no card, e o resto está a um clique no perfil do jogador.
 */
@Component({
  selector: 'app-match-roster',
  standalone: true,
  imports: [AvatarComponent],
  templateUrl: './match-roster.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './match-roster.component.scss',
})
export class MatchRosterComponent {
  private readonly _shell = inject(ShellStateService);

  public readonly team = input.required<ITeam>();

  public readonly teamLogo = computed(() => teamLogo(this.team().logo));

  public agentAvatar(player: IMatchPlayer): string {
    return agentAvatar(player.agentAvatar);
  }

  /**
   * Só o `id` sobe para o shell.
   *
   * A composição conhece ACS e K/D daquela partida, mas não o perfil inteiro;
   * mandar esse recorte faria o mesmo jogador abrir completo vindo da busca e
   * pela metade vindo daqui. Com o id, o modal busca o detalhe no catálogo e
   * abre igual venha de onde vier.
   */
  public openPlayer(player: IMatchPlayer): void {
    this._shell.openPlayerProfile(player.id);
  }

  public openTeam(): void {
    this._shell.openTeamProfile(this.team().id);
  }
}
