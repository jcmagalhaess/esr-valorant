import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CatalogService } from '../../../../core/data/catalog.service';
import { I18nService } from '../../../../core/i18n/i18n.service';
import { RegionFilterComponent } from '../../../../core/region-filter/region-filter.component';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { AgentAvatarComponent } from '../../../../shared/components/agent-avatar/agent-avatar.component';
import { AvatarComponent } from '../../../../shared/components/avatar/avatar.component';
import { teamLogo } from '../../../../shared/configs/assets.config';
import { IRankedPlayer } from '../../../../shared/models/player.model';
import {
  formatDecimal,
  formatInteger,
  formatPercent,
} from '../../../../shared/utils/format-number';
import {
  ariaSortOf,
  ISortColumn,
  ISortState,
  nextSortState,
  sortFactor,
} from '../../../../shared/utils/table-sort';

/** Uma linha já resolvida: nada é formatado no template. */
interface IStatRow {
  id: string;
  rank: number;
  nickname: string;
  agent: string;
  teamId: string;
  teamName: string;
  teamShort: string;
  teamLogo: string;
  /** Nacionalidade, ou travessão quando a origem não sabe. */
  country: string;
  rating: string;
  acs: string;
  kd: string;
  adr: string;
  kast: string;
}

type StatKey = 'nickname' | 'team' | 'country' | 'rating' | 'acs' | 'kd' | 'adr' | 'kast';

const COLUMNS: readonly ISortColumn<StatKey>[] = [
  { key: 'nickname', labelKey: 'statistics.columns.player', numeric: false },
  { key: 'team', labelKey: 'statistics.columns.team', numeric: false },
  // **País, e não região.** Região é do clube: um brasileiro que assina com a
  // FNATIC passaria a ser "EMEA" nesta coluna sem deixar de ser brasileiro, e
  // o valor mudaria sozinho na primeira janela de transferências. O circuito
  // continua sendo o filtro — ele é atributo do clube, e é assim que os chips
  // do shell o tratam.
  { key: 'country', labelKey: 'statistics.columns.country', numeric: false },
  // "Rating 2.1" por extenso: é a versão da fórmula, e escrever só "Rating"
  // deixaria a coluna ambígua ao lado de um HLTV 2.0 em qualquer outra aba.
  // As cinco colunas numéricas são glossário — não traduzem.
  { key: 'rating', labelKey: 'glossary.rating', numeric: true },
  { key: 'acs', labelKey: 'glossary.acs', numeric: true },
  { key: 'kd', labelKey: 'glossary.kd', numeric: true },
  { key: 'adr', labelKey: 'glossary.adr', numeric: true },
  { key: 'kast', labelKey: 'glossary.kast', numeric: true },
];

/**
 * Teto de renderização, e não de ranking.
 *
 * Com fixture são ~65 jogadores e nada é cortado; com API, um circuito inteiro
 * mandaria centenas de linhas para o DOM de uma tabela que ninguém rola até o
 * fim. O corte vem **depois** da ordenação, sempre — ver `rows`.
 */
const MAX_ROWS = 100;

/**
 * A aba Statistics: uma linha por jogador, ordenável por coluna.
 *
 * Os números são os mesmos de `players.registry` — a lista única —, pela mesma
 * porta (`CatalogService`) que o Weekly Ranking e o modal do jogador usam. É
 * isso que mantém `aspas` com o mesmo rating nos três lugares; a versão antiga
 * dessa tela no briefing tinha um fixture próprio, e foi exatamente onde os
 * números começaram a divergir.
 *
 * A busca e a região vêm do shell e **não** têm controle próprio aqui: o campo
 * de busca é o da barra de filtros (amanhã, o da topbar do Host) e os chips são
 * os mesmos da agenda. Dois campos de busca na mesma página é a forma clássica
 * de a pessoa digitar no errado.
 */
@Component({
  selector: 'app-statistics',
  standalone: true,
  imports: [AvatarComponent, AgentAvatarComponent, RegionFilterComponent],
  templateUrl: './statistics.component.html',
  styleUrl: './statistics.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatisticsComponent {
  private readonly _catalog = inject(CatalogService);
  private readonly _shell = inject(ShellStateService);
  private readonly _i18n = inject(I18nService);

  protected readonly t = this._i18n.t;

  protected readonly columns = COLUMNS;

  protected readonly sort = signal<ISortState<StatKey>>({ key: 'rating', direction: 'desc' });

  private readonly _players: readonly IRankedPlayer[] = this._catalog.playerStats();

  /**
   * O recorte do shell: região e busca.
   *
   * A busca casa nick **e** time, por `includes` em minúsculas — e não por
   * `RegExp`, porque metacaractere digitado no campo (`(`, `*`, `[`) viraria um
   * padrão inválido ou catastrófico. Mesma política de `searchMatches`.
   */
  private readonly _filtered = computed<readonly IRankedPlayer[]>(() => {
    const region = this._shell.region();
    const needle = this._shell.searchQuery().trim().toLowerCase();

    return this._players.filter((player) => {
      if (region !== 'all' && player.region !== region) return false;
      if (needle === '') return true;

      return (
        player.nickname.toLowerCase().includes(needle) ||
        player.teamName.toLowerCase().includes(needle) ||
        player.team.toLowerCase().includes(needle)
      );
    });
  });

  protected readonly total = computed(() => this._filtered().length);

  /** Separa "não há jogador" de "os filtros zeraram a tabela". */
  protected readonly filteredOut = computed(
    () => this.total() === 0 && this._shell.hasActiveFilters()
  );

  /**
   * A ordenação acontece sobre a lista **inteira**, e só depois vem o corte de
   * renderização.
   *
   * O contrário — cortar e depois ordenar — mentiria: "ADR crescente" sobre um
   * top 100 por rating não é o menor ADR da liga, é o menor ADR entre os cem
   * melhores, que não é o que a coluna promete.
   */
  protected readonly rows = computed<readonly IStatRow[]>(() => {
    const { key, direction } = this.sort();
    const factor = sortFactor(direction);
    const locale = this._i18n.intlLocale();

    return [...this._filtered()]
      // Desempate fixo por rating e nick: sem ele, dois jogadores com o mesmo
      // ACS trocariam de lugar a cada clique em outra coluna, e a tabela
      // pareceria instável.
      .sort(
        (a, b) =>
          factor * this._compare(a, b, key) ||
          b.rating - a.rating ||
          a.nickname.localeCompare(b.nickname)
      )
      .slice(0, MAX_ROWS)
      .map((player, index) => ({
        id: player.id,
        rank: index + 1,
        nickname: player.nickname,
        agent: player.agent,
        teamId: player.teamId,
        teamName: player.teamName,
        teamShort: player.team,
        teamLogo: teamLogo(player.teamLogo),
        // Travessão, e não vazio: célula em branco numa tabela lê como erro de
        // render, e o travessão diz "não sabemos" — que é o que é.
        country: player.country === '' ? '—' : player.country,
        // Formatação aqui, e não no template: duas casas no rating e nenhuma no
        // ACS é decisão de leitura, e o template não escolhe casa decimal. O
        // separador decimal é do idioma, e por isso o `locale` entra.
        rating: formatDecimal(player.rating, locale),
        acs: formatInteger(player.acs, locale),
        kd: formatDecimal(player.kd, locale),
        adr: formatInteger(player.adr, locale),
        kast: formatPercent(player.kast, locale),
      }));
  });

  protected sortBy(column: ISortColumn<StatKey>): void {
    this.sort.update((state) => nextSortState(state, column));
  }

  protected ariaSort(column: ISortColumn<StatKey>): 'ascending' | 'descending' | 'none' {
    return ariaSortOf(this.sort(), column);
  }

  protected isSorted(column: ISortColumn<StatKey>): boolean {
    return this.sort().key === column.key;
  }

  /** Só o `id` sobe para o shell — a pilha de perfis é dele, não desta tela. */
  protected openPlayer(row: IStatRow): void {
    this._shell.openPlayerProfile(row.id);
  }

  /**
   * Time sem `id` não abre nada.
   *
   * A célula ainda desenha o nome; o que ela não faz é virar botão. Oferecer o
   * clique e não ir a lugar nenhum é pior que não oferecer.
   */
  protected openTeam(row: IStatRow): void {
    if (row.teamId === '') return;

    this._shell.openTeamProfile(row.teamId);
  }

  /**
   * Comparador no sentido **decrescente**: negativo põe `a` na frente.
   *
   * Um sentido só, invertido por `sortFactor`. Escrever os dois aqui dobraria o
   * número de casos e deixaria uma coluna com a inversão errada sem ninguém
   * perceber — a seta continua aparecendo.
   */
  private _compare(a: IRankedPlayer, b: IRankedPlayer, key: StatKey): number {
    switch (key) {
      case 'nickname':
        // `localeCompare` e não `<`: ordenação por code point põe `Zellsis`
        // antes de `aspas`, porque maiúscula vem antes de minúscula.
        return b.nickname.localeCompare(a.nickname);
      case 'team':
        return b.teamName.localeCompare(a.teamName);
      case 'country':
        return b.country.localeCompare(a.country);
      case 'acs':
        return b.acs - a.acs;
      case 'kd':
        return b.kd - a.kd;
      case 'adr':
        return b.adr - a.adr;
      case 'kast':
        return b.kast - a.kast;
      default:
        return b.rating - a.rating;
    }
  }
}
