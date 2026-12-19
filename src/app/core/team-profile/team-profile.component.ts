import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { ShellStateService } from '../state/shell-state.service';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';
import { agentAvatar, teamLogo } from '../../shared/configs/assets.config';
import { MATCHES } from '../../features/schedule/data/schedule.fixture';
import { IMatchPlayer, ITeam } from '../../features/schedule/models/match.model';
import { ITeamProfile } from '../../shared/models/player.model';

/**
 * Perfil do time, aberto a partir de um card de transferência ou de uma
 * composição.
 *
 * O roster vem das partidas: é a única fonte que temos hoje, e por isso um
 * time sem partida no fixture abre sem elenco em vez de não abrir. Quando o
 * `backend` tiver o endpoint de times, a origem troca aqui dentro.
 */
@Component({
  selector: 'val-team-profile',
  standalone: true,
  imports: [AvatarComponent],
  templateUrl: './team-profile.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './team-profile.component.scss',
  host: {
    '(document:keydown.escape)': 'close.emit()',
  },
})
export class TeamProfileComponent {
  private readonly _shell = inject(ShellStateService);

  public readonly team = input.required<ITeamProfile>();

  public readonly close = output<void>();

  private readonly _dialog = viewChild.required<ElementRef<HTMLElement>>('dialog');

  public readonly logo = computed(() => teamLogo(this.team().logo));

  /** Composição mais recente vista em partida — a última do fixture vence. */
  public readonly roster = computed<readonly IMatchPlayer[]>(() => {
    const id = this.team().id;

    // `reverse().find()` em vez de `findLast()`, que exige lib es2023 — subir
    // o alvo do projeto inteiro por causa de uma linha não se paga.
    const sides: ITeam[] = MATCHES.flatMap((match) => [match.team1, match.team2]);

    return [...sides].reverse().find((side) => side.id === id)?.roster ?? [];
  });

  public agentAvatar(player: IMatchPlayer): string {
    return agentAvatar(player.agentAvatar);
  }

  /** Time → Jogador, com o modal trocando em vez de empilhar. */
  public openPlayer(player: IMatchPlayer): void {
    this._shell.openPlayerProfile({
      id: player.id,
      nickname: player.nickname,
      agent: player.agent,
      agentAvatar: player.agentAvatar,
      team: this.team().name,
      teamLogo: this.team().logo,
      acs: player.acs,
      kd: player.kd,
    });
  }

  constructor() {
    afterNextRender(() => this._dialog().nativeElement.focus());
  }
}
