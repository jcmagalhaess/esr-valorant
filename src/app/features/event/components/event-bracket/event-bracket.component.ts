import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { REMOTE_ROOT_ROUTE } from '../../../../core/layout/remote-root-route';
import { ClockService } from '../../../../core/state/clock.service';
import { AvatarComponent } from '../../../../shared/components/avatar/avatar.component';
import { teamLogo } from '../../../../shared/configs/assets.config';
import { IBracketMatch, IBracketRound } from '../../../../shared/models/event.model';
import { formatDay } from '../../../../shared/utils/format-date';

/** Um lado do confronto, já resolvido para o que a coluna desenha. */
interface IBracketSide {
  /** `A definir` quando a vaga ainda não tem dono — e aí não há logo nem clique. */
  name: string;
  logo: string;
  known: boolean;
  /** Vazio enquanto a partida não começou: `0` marcado não é `0` jogado. */
  score: string;
  outcome: 'win' | 'loss' | 'none';
}

interface IBracketCard {
  id: string;
  sides: readonly IBracketSide[];
  status: string;
  /** `Agendado`, `Ao vivo`, `Encerrado` — vira modificador de classe. */
  tone: string;
  when: string;
  /**
   * `null` quando o confronto ainda não tem partida na agenda. `string[]` e não
   * `readonly`: é o que o `routerLink` aceita.
   */
  link: string[] | null;
}

interface IBracketColumn {
  id: string;
  label: string;
  cards: readonly IBracketCard[];
}

const TONES: Record<string, string> = {
  done: 'Encerrado',
  live: 'Ao vivo',
  scheduled: 'Agendado',
};

/**
 * O chaveamento, uma coluna por rodada.
 *
 * Largura é da natureza do bracket: uma chave de 16 não cabe em tela de
 * celular, e espremer as colunas transformaria nome de time em reticências.
 * Por isso a grade rola na horizontal dentro do próprio bloco, em vez de a
 * página inteira ganhar barra lateral.
 */
@Component({
  selector: 'app-event-bracket',
  standalone: true,
  imports: [RouterLink, AvatarComponent],
  templateUrl: './event-bracket.component.html',
  styleUrl: './event-bracket.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventBracketComponent {
  private readonly _clock = inject(ClockService);

  /** Mount point do remote: é contra ele que os links do chaveamento resolvem. */
  protected readonly remoteRoot = inject(REMOTE_ROOT_ROUTE);

  public readonly rounds = input.required<readonly IBracketRound[]>();

  protected readonly columns = computed<readonly IBracketColumn[]>(() => {
    const timezone = this._clock.timezone();

    return this.rounds().map((round) => ({
      id: round.id,
      label: round.label,
      cards: round.matches.map((match) => this._card(match, timezone)),
    }));
  });

  private _card(match: IBracketMatch, timezone: string): IBracketCard {
    return {
      id: match.id,
      sides: [this._side(match, 'a'), this._side(match, 'b')],
      status: TONES[match.status],
      tone: match.status,
      // Data vazia é o normal numa chave que ainda não foi marcada; `formatDay`
      // devolveria `--`, que ocupa espaço sem informar nada.
      when: match.date === '' ? '' : formatDay(match.date, timezone),
      // A partir da **raiz do remote**, via `[relativeTo]`. Contar `..` daqui
      // não funciona: a navegação relativa sobe um segmento e para no teto da
      // rota atual, então o segundo `..` sairia literal na URL e o link não
      // levaria a lugar nenhum. Rota absoluta também não serve — funciona
      // rodando sozinho e, dentro do Host, navega para **fora** do Valorant.
      link: match.matchId === null ? null : ['schedule', 'match', match.matchId],
    };
  }

  private _side(match: IBracketMatch, side: 'a' | 'b'): IBracketSide {
    const team = side === 'a' ? match.teamA : match.teamB;
    const score = side === 'a' ? match.scoreA : match.scoreB;

    if (team === null) {
      return { name: 'A definir', logo: '', known: false, score: '', outcome: 'none' };
    }

    return {
      name: team.name,
      logo: teamLogo(team.logo),
      known: true,
      score: match.status === 'scheduled' ? '' : String(score),
      outcome:
        match.winnerId === null ? 'none' : match.winnerId === team.id ? 'win' : 'loss',
    };
  }
}
