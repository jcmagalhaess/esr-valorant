import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { AvatarComponent } from '../../../../shared/components/avatar/avatar.component';
import { agentAvatar, teamLogo } from '../../../../shared/configs/assets.config';
import { IEventLeader } from '../../../../shared/models/event.model';

interface ILeaderView {
  playerId: string;
  rank: number;
  nickname: string;
  agent: string;
  avatar: string;
  teamId: string;
  teamName: string;
  teamLogo: string;
  rating: string;
  acs: string;
  kd: string;
  series: string;
}

/** Quantos nomes a tabela mostra. Dez é um top de torneio; cinquenta é um banco de dados. */
const LIMIT = 10;

/**
 * Líderes do torneio.
 *
 * Os números são **deste** torneio, e não a linha de temporada do jogador —
 * quem monta a média é `events.fixture`, a partir das séries do evento que
 * estão na agenda. Misturar as duas faria a aba repetir o Weekly Ranking com
 * outro título.
 */
@Component({
  selector: 'app-event-stats',
  standalone: true,
  imports: [AvatarComponent],
  templateUrl: './event-stats.component.html',
  styleUrl: './event-stats.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventStatsComponent {
  public readonly leaders = input.required<readonly IEventLeader[]>();

  public readonly openPlayer = output<string>();

  public readonly openTeam = output<string>();

  protected readonly rows = computed<readonly ILeaderView[]>(() =>
    this.leaders().slice(0, LIMIT).map((leader, index) => ({
      playerId: leader.playerId,
      rank: index + 1,
      nickname: leader.nickname,
      agent: leader.agent,
      avatar: agentAvatar(leader.agentAvatar),
      teamId: leader.team.id,
      teamName: leader.team.name,
      teamLogo: teamLogo(leader.team.logo),
      // Formatação aqui, e não no template: duas casas no rating e nenhuma no
      // ACS é decisão de leitura, e o template não escolhe casa decimal.
      rating: leader.rating.toFixed(2),
      acs: `${ leader.acs }`,
      kd: leader.kd.toFixed(2),
      series: `${ leader.series }`,
    }))
  );
}
