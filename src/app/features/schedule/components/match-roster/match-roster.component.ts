import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { AvatarComponent } from '../../../../shared/components/avatar/avatar.component';
import { agentAvatar, teamLogo } from '../../../../shared/configs/assets.config';
import { IMatchPlayer, ITeam } from '../../models/match.model';

/**
 * Composição de um time, com retrato do agente e os dois números em destaque.
 *
 * Compartilhado entre o accordion do card e o Match Center — a mesma lista
 * aparece nos dois, e uma segunda cópia divergiria na primeira mudança.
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

  /** Maior ACS do time — é o "destaque" que o card promete. */
  public readonly topAcs = computed(() =>
    this.team().roster.reduce((best, player) => (player.acs > best ? player.acs : best), 0)
  );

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
