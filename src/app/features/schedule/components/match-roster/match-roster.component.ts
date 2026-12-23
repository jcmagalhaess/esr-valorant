import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { I18nService } from '../../../../core/i18n/i18n.service';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { AgentAvatarComponent } from '../../../../shared/components/agent-avatar/agent-avatar.component';
import { AvatarComponent } from '../../../../shared/components/avatar/avatar.component';
import { teamLogo } from '../../../../shared/configs/assets.config';
import { ITeamRef } from '../../../../shared/models/team.model';
import { IAgentPick } from '../../models/match-detail.model';

/**
 * Composição de um time: cinco retratos de agente, com o agente sob cada um.
 *
 * Recebe time e escalação **separados** porque a mesma tira serve a dois
 * recortes: o elenco da série, no Match Center, e a escalação de um mapa, no
 * card da agenda — agente é escolha por mapa, e a mesma pessoa aparece de Jett
 * num e de Raze no outro.
 *
 * K/D e ACS não moram aqui. Dez linhas de números abertas de uma vez competiam
 * com o placar da própria partida; quem decidiu aparece nos Destaques, e o
 * resto está a um clique no perfil do jogador.
 */
@Component({
  selector: 'app-match-roster',
  standalone: true,
  imports: [AvatarComponent, AgentAvatarComponent],
  templateUrl: './match-roster.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './match-roster.component.scss',
})
export class MatchRosterComponent {
  private readonly _shell = inject(ShellStateService);

  public readonly t = inject(I18nService).t;

  public readonly team = input.required<ITeamRef>();

  public readonly players = input.required<readonly IAgentPick[]>();

  public readonly teamLogo = computed(() => teamLogo(this.team().logo));

  /**
   * Só o `id` sobe para o shell.
   *
   * A composição conhece o agente daquele mapa, mas não o perfil inteiro;
   * mandar esse recorte faria o mesmo jogador abrir completo vindo da busca e
   * pela metade vindo daqui. Com o id, o modal busca o detalhe no catálogo e
   * abre igual venha de onde vier.
   */
  public openPlayer(player: IAgentPick): void {
    this._shell.openPlayerProfile(player.playerId);
  }

  public openTeam(): void {
    this._shell.openTeamProfile(this.team().id);
  }
}
