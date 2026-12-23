import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { I18nService } from '../../../../core/i18n/i18n.service';
import { AvatarComponent } from '../../../../shared/components/avatar/avatar.component';
import { AgentAvatarComponent } from '../../../../shared/components/agent-avatar/agent-avatar.component';
import { teamLogo } from '../../../../shared/configs/assets.config';
import { IEventLeader } from '../../../../shared/models/event.model';
import { formatDecimal, formatInteger } from '../../../../shared/utils/format-number';
import {
  ariaSortOf,
  ISortColumn,
  ISortState,
  nextSortState,
  sortFactor,
} from '../../../../shared/utils/table-sort';

interface ILeaderView {
  playerId: string;
  rank: number;
  nickname: string;
  agent: string;
  teamId: string;
  teamName: string;
  teamLogo: string;
  rating: string;
  acs: string;
  kd: string;
  series: string;
}

/** As colunas que aceitam ordenação. O `#` fica de fora: ele **é** a ordem. */
export type StatsSortKey = 'nickname' | 'team' | 'rating' | 'acs' | 'kd' | 'series';

type IStatsColumn = ISortColumn<StatsSortKey>;

const COLUMNS: readonly IStatsColumn[] = [
  { key: 'nickname', labelKey: 'event.stats.columns.player', numeric: false },
  { key: 'team', labelKey: 'event.stats.columns.team', numeric: false },
  { key: 'rating', labelKey: 'glossary.ratingShort', numeric: true },
  { key: 'acs', labelKey: 'glossary.acs', numeric: true },
  { key: 'kd', labelKey: 'glossary.kd', numeric: true },
  { key: 'series', labelKey: 'event.stats.columns.series', numeric: true },
];

/**
 * Teto de renderização, e não de ranking.
 *
 * Com fixture são vinte jogadores e nada é cortado; com API, uma fase de
 * grupos de dezesseis times mandaria oitenta linhas para o DOM de uma aba que
 * ninguém rola até o fim.
 */
const MAX_ROWS = 50;

/**
 * Líderes do torneio, ordenáveis por coluna.
 *
 * Os números são **deste** torneio, e não a linha de temporada do jogador —
 * quem monta a média é `events.fixture`, a partir das séries do evento que
 * estão na agenda. Misturar as duas faria a aba repetir o Weekly Ranking com
 * outro título.
 *
 * A ordenação acontece sobre a lista **inteira**, e só depois vem o corte de
 * renderização. O contrário — cortar e depois ordenar — mentiria: "ACS
 * crescente" sobre um top 10 por rating não é o menor ACS do torneio, é o
 * menor ACS entre os dez melhores, que não é o que a coluna promete.
 */
@Component({
  selector: 'app-event-stats',
  standalone: true,
  imports: [AvatarComponent, AgentAvatarComponent],
  templateUrl: './event-stats.component.html',
  styleUrl: './event-stats.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventStatsComponent {
  private readonly _i18n = inject(I18nService);

  protected readonly t = this._i18n.t;

  public readonly leaders = input.required<readonly IEventLeader[]>();

  public readonly openPlayer = output<string>();

  public readonly openTeam = output<string>();

  protected readonly columns = COLUMNS;

  /**
   * Estado da ordenação em `table-sort`, como a tabela de Statistics.
   *
   * As duas eram escritas à parte — sentido inicial por tipo de coluna,
   * inversão no segundo clique e `aria-sort`, tudo duplicado. É a duplicação
   * que `table-sort.ts` existe para fechar: com a regra em dois lugares, uma
   * delas ganha a inversão errada e ninguém nota, porque a seta continua
   * aparecendo.
   */
  protected readonly sort = signal<ISortState<StatsSortKey>>({
    key: 'rating',
    direction: 'desc',
  });

  protected readonly rows = computed<readonly ILeaderView[]>(() => {
    const { key, direction } = this.sort();
    const factor = sortFactor(direction);
    const locale = this._i18n.intlLocale();

    return [...this.leaders()]
      // Desempate fixo por rating e nick: sem ele, dois jogadores com o mesmo
      // ACS trocariam de lugar a cada clique em outra coluna, e a tabela
      // pareceria instável.
      .sort((a, b) => factor * this._compare(a, b, key) || b.rating - a.rating
        || a.nickname.localeCompare(b.nickname))
      .slice(0, MAX_ROWS)
      .map((leader, index) => ({
        playerId: leader.playerId,
        rank: index + 1,
        nickname: leader.nickname,
        agent: leader.agent,
        teamId: leader.team.id,
        teamName: leader.team.name,
        teamLogo: teamLogo(leader.team.logo),
        // Formatação aqui, e não no template: duas casas no rating e nenhuma
        // no ACS é decisão de leitura, e o template não escolhe casa decimal.
        rating: formatDecimal(leader.rating, locale),
        acs: formatInteger(leader.acs, locale),
        kd: formatDecimal(leader.kd, locale),
        series: formatInteger(leader.series, locale),
      }));
  });

  protected sortBy(column: IStatsColumn): void {
    this.sort.update((state) => nextSortState(state, column));
  }

  protected ariaSort(column: IStatsColumn): 'ascending' | 'descending' | 'none' {
    return ariaSortOf(this.sort(), column);
  }

  protected isSorted(column: IStatsColumn): boolean {
    return this.sort().key === column.key;
  }

  /**
   * Comparador no sentido **decrescente**: negativo põe `a` na frente.
   *
   * Um sentido só, invertido por `factor` em `rows`. Escrever os dois sentidos
   * aqui dobraria o número de casos e deixaria uma coluna com a inversão
   * errada sem ninguém perceber.
   */
  private _compare(a: IEventLeader, b: IEventLeader, key: StatsSortKey): number {
    switch (key) {
      case 'nickname':
        // `localeCompare` e não `<`: ordenação de nick com acento e caixa
        // mista por code point põe `Zellsis` antes de `aspas`.
        return b.nickname.localeCompare(a.nickname);
      case 'team':
        return b.team.name.localeCompare(a.team.name);
      case 'acs':
        return b.acs - a.acs;
      case 'kd':
        return b.kd - a.kd;
      case 'series':
        return b.series - a.series;
      default:
        return b.rating - a.rating;
    }
  }
}
