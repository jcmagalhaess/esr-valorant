import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { REMOTE_ROOT_ROUTE } from '../../../../core/layout/remote-root-route';
import { ClockService } from '../../../../core/state/clock.service';
import { AvatarComponent } from '../../../../shared/components/avatar/avatar.component';
import { teamLogo } from '../../../../shared/configs/assets.config';
import { IBracketMatch, IBracketRound } from '../../../../shared/models/event.model';
import { formatDay, formatTime } from '../../../../shared/utils/format-date';
import { CountdownComponent } from '../../../schedule/components/countdown/countdown.component';

interface ISeriesSide {
  teamId: string | null;
  name: string;
  logo: string;
  score: string;
  winner: boolean;
}

interface ISeriesRow {
  id: string;
  sides: readonly ISeriesSide[];
  status: string;
  tone: string;
  /** `21 Nov · 19:30`, no fuso do relógio único. Vazio quando não há data. */
  when: string;
  /** Só para série futura **com** data: é o que o contador conta. */
  countdownTo: string;
  link: string[] | null;
  label: string;
}

interface ISeriesGroup {
  id: string;
  label: string;
  rows: readonly ISeriesRow[];
}

const TONES: Record<string, string> = {
  done: 'FINAL',
  live: 'LIVE',
  scheduled: 'UPCOMING',
};

/**
 * As séries do torneio, agrupadas por rodada.
 *
 * Mesma origem do chaveamento — o `bracket` — e não uma segunda lista: a aba
 * Partidas é a leitura linear da mesma chave, e duas listas divergiriam na
 * primeira rodada nova.
 *
 * O contador regressivo só aparece em série futura **com data marcada**. Um
 * contador sobre data vazia mostraria `00:00:00` para sempre, que parece uma
 * partida começando agora.
 */
@Component({
  selector: 'app-event-matches',
  standalone: true,
  imports: [RouterLink, AvatarComponent, CountdownComponent],
  templateUrl: './event-matches.component.html',
  styleUrl: './event-matches.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventMatchesComponent {
  private readonly _clock = inject(ClockService);

  protected readonly remoteRoot = inject(REMOTE_ROOT_ROUTE);

  public readonly rounds = input.required<readonly IBracketRound[]>();

  /** Com Sem Spoilers ligado o placar não é renderizado — nem a marca de vencedor. */
  public readonly showResults = input(true);

  public readonly openTeam = output<string>();

  protected readonly groups = computed<readonly ISeriesGroup[]>(() =>
    this.rounds().map((round) => ({
      id: round.id,
      label: round.label,
      rows: round.matches.map((match) => this._row(match)),
    }))
  );

  protected pickTeam(side: ISeriesSide): void {
    if (side.teamId !== null) this.openTeam.emit(side.teamId);
  }

  private _row(match: IBracketMatch): ISeriesRow {
    const timezone = this._clock.timezone();
    const sides = [this._side(match, 'a'), this._side(match, 'b')];
    const when = match.date === ''
      ? ''
      : `${ formatDay(match.date, timezone) } · ${ formatTime(match.date, timezone) }`;

    return {
      id: match.id,
      sides,
      status: TONES[match.status],
      tone: match.status,
      when,
      countdownTo: match.status === 'scheduled' && match.date !== '' ? match.date : '',
      link: match.matchId === null ? null : ['schedule', 'match', match.matchId],
      label: `Abrir Match Center: ${ sides.map((side) => side.name).join(' vs ') }`,
    };
  }

  private _side(match: IBracketMatch, side: 'a' | 'b'): ISeriesSide {
    const team = side === 'a' ? match.teamA : match.teamB;
    const score = side === 'a' ? match.scoreA : match.scoreB;
    const hide = !this.showResults();

    if (team === null) {
      return { teamId: null, name: 'A definir', logo: '', score: '', winner: false };
    }

    return {
      teamId: team.id,
      name: team.name,
      logo: teamLogo(team.logo),
      // Com Sem Spoilers o número **não entra no DOM**: escondê-lo por CSS o
      // deixaria ao alcance do inspetor e do leitor de tela.
      score: match.status === 'scheduled' || hide ? '' : String(score),
      winner: !hide && match.winnerId === team.id,
    };
  }
}
