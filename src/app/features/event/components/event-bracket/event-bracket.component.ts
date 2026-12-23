import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '../../../../core/i18n/i18n.service';
import { REMOTE_ROOT_ROUTE } from '../../../../core/layout/remote-root-route';
import { ClockService } from '../../../../core/state/clock.service';
import { AvatarComponent } from '../../../../shared/components/avatar/avatar.component';
import { teamLogo } from '../../../../shared/configs/assets.config';
import {
  BracketSection,
  IBracketMatch,
  IBracketRound,
} from '../../../../shared/models/event.model';
import { formatDay } from '../../../../shared/utils/format-date';

/** Um lado do confronto, já resolvido para o que a coluna desenha. */
interface IBracketSide {
  /** `null` quando a vaga ainda não tem dono — e aí não há logo nem clique. */
  teamId: string | null;
  name: string;
  logo: string;
  /** Vazio enquanto a partida não começou: `0` marcado não é `0` jogado. */
  score: string;
  outcome: 'win' | 'loss' | 'none';
}

interface IBracketCard {
  id: string;
  sides: readonly IBracketSide[];
  /** `LIVE`, `FINAL`, `UPCOMING`. */
  status: string;
  tone: string;
  when: string;
  /**
   * `null` quando o confronto ainda não tem partida na agenda. `string[]` e não
   * `readonly`: é o que o `routerLink` aceita.
   */
  link: string[] | null;
  /** O que o leitor de tela ouve no link que cobre o card. */
  label: string;
  /** `3 / span 2` — a posição na grade da seção. Ver `_rows`. */
  row: string;
  fed: boolean;
  feeds: boolean;
}

interface IBracketColumn {
  id: string;
  label: string;
  cards: readonly IBracketCard[];
}

interface IBracketSectionView {
  id: BracketSection;
  label: string;
  /** Quantas faixas a grade da seção tem — a primeira rodada define. */
  rows: number;
  columns: readonly IBracketColumn[];
}

const TONE_KEYS: Record<string, string> = {
  done: 'common.status.finished',
  live: 'common.status.live',
  scheduled: 'common.status.upcoming',
};

/** Glossário: `Upper Bracket`, `Lower Bracket` e `Grand Final` não traduzem. */
const SECTION_LABEL_KEYS: Record<BracketSection, string> = {
  upper: 'glossary.upperBracket',
  lower: 'glossary.lowerBracket',
  final: 'glossary.grandFinal',
};

const SECTION_ORDER: readonly BracketSection[] = ['upper', 'lower', 'final'];

/**
 * O chaveamento, uma coluna por rodada e uma faixa por seção da chave.
 *
 * **O alinhamento é feito pela grade, não por margem.** Cada card ocupa
 * `2^rodada` faixas da seção e se centraliza nelas, então a Upper Final nasce
 * exatamente no meio das duas Upper Semifinals que a alimentam — e os
 * conectores podem ser desenhados em 25% e 75% da faixa, que é onde os dois
 * confrontos anteriores estão. Centralizar com margem fixa funcionaria só para
 * a chave deste fixture.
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
  private readonly _i18n = inject(I18nService);

  protected readonly t = this._i18n.t;

  /** Mount point do remote: é contra ele que os links do chaveamento resolvem. */
  protected readonly remoteRoot = inject(REMOTE_ROOT_ROUTE);

  public readonly rounds = input.required<readonly IBracketRound[]>();

  /** Clique no nome do time → perfil do time. O container decide o que fazer. */
  public readonly openTeam = output<string>();

  protected readonly sections = computed<readonly IBracketSectionView[]>(() => {
    const timezone = this._clock.timezone();
    const locale = this._i18n.intlLocale();
    const rounds = this.rounds();

    return SECTION_ORDER.flatMap((section) => {
      const owned = rounds.filter((round) => round.section === section);

      if (owned.length === 0) return [];

      // A primeira rodada da seção define a altura da grade; as seguintes
      // ocupam o dobro de faixas a cada passo, que é como uma chave encolhe.
      const rows = owned[0].matches.length;

      return [{
        id: section,
        label: this.t(SECTION_LABEL_KEYS[section]),
        rows,
        // `round.label` (`Upper Semifinals`, `Grand Final`) vem do **dado**, e
        // não do dicionário: é como a organização do torneio nomeou a rodada.
        columns: owned.map((round, index) => ({
          id: round.id,
          label: round.label,
          cards: round.matches.map((match, position) =>
            this._card(match, locale, timezone, index, position, owned.length)
          ),
        })),
      }];
    });
  });

  protected pickTeam(side: IBracketSide): void {
    if (side.teamId !== null) this.openTeam.emit(side.teamId);
  }

  private _card(
    match: IBracketMatch,
    locale: string,
    timezone: string,
    column: number,
    position: number,
    columns: number
  ): IBracketCard {
    const sides = [this._side(match, 'a'), this._side(match, 'b')];
    const names = sides.map((side) => side.name).join(' vs ');

    return {
      id: match.id,
      sides,
      status: this.t(TONE_KEYS[match.status]),
      tone: match.status,
      // Data vazia é o normal numa chave que ainda não foi marcada; `formatDay`
      // devolveria `--`, que ocupa espaço sem informar nada.
      when: match.date === '' ? '' : formatDay(match.date, locale, timezone),
      // A partir da **raiz do remote**, via `[relativeTo]`. Contar `..` daqui
      // não funciona: a navegação relativa sobe um segmento e para no teto da
      // rota atual, então o segundo `..` sairia literal na URL e o link não
      // levaria a lugar nenhum. Rota absoluta também não serve — funciona
      // rodando sozinho e, dentro do Host, navega para **fora** do Valorant.
      link: match.matchId === null ? null : ['schedule', 'match', match.matchId],
      label: this.t('event.bracket.openMatchCenter', { teams: names }),
      row: this._row(column, position),
      fed: column > 0,
      feeds: column < columns - 1,
    };
  }

  /**
   * `início / span altura` na grade da seção.
   *
   * Rodada 0 ocupa uma faixa por confronto; cada rodada seguinte ocupa o dobro
   * da anterior, começando onde o par que a alimenta começou. É a mesma conta
   * que uma chave faz no papel.
   */
  private _row(column: number, position: number): string {
    const span = 2 ** column;

    return `${ position * span + 1 } / span ${ span }`;
  }

  private _side(match: IBracketMatch, side: 'a' | 'b'): IBracketSide {
    const team = side === 'a' ? match.teamA : match.teamB;
    const score = side === 'a' ? match.scoreA : match.scoreB;

    if (team === null) {
      return { teamId: null, name: this.t('common.tbd'), logo: '', score: '', outcome: 'none' };
    }

    return {
      teamId: team.id,
      name: team.name,
      logo: teamLogo(team.logo),
      score: match.status === 'scheduled' ? '' : String(score),
      outcome:
        match.winnerId === null ? 'none' : match.winnerId === team.id ? 'win' : 'loss',
    };
  }
}
