import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { AvatarComponent } from '../../../../shared/components/avatar/avatar.component';
import { AgentAvatarComponent } from '../../../../shared/components/agent-avatar/agent-avatar.component';
import { teamLogo } from '../../../../shared/configs/assets.config';
import { IEventLeader } from '../../../../shared/models/event.model';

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

export type SortDirection = 'asc' | 'desc';

interface IStatsColumn {
  key: StatsSortKey;
  label: string;
  /** Texto alinha à esquerda; número, à direita. */
  numeric: boolean;
}

const COLUMNS: readonly IStatsColumn[] = [
  { key: 'nickname', label: 'Jogador', numeric: false },
  { key: 'team', label: 'Time', numeric: false },
  { key: 'rating', label: 'Rating', numeric: true },
  { key: 'acs', label: 'ACS', numeric: true },
  { key: 'kd', label: 'K/D', numeric: true },
  { key: 'series', label: 'Séries', numeric: true },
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
  public readonly leaders = input.required<readonly IEventLeader[]>();

  public readonly openPlayer = output<string>();

  public readonly openTeam = output<string>();

  protected readonly columns = COLUMNS;

  protected readonly sortKey = signal<StatsSortKey>('rating');

  protected readonly direction = signal<SortDirection>('desc');

  protected readonly rows = computed<readonly ILeaderView[]>(() => {
    const key = this.sortKey();
    const factor = this.direction() === 'asc' ? -1 : 1;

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
        rating: leader.rating.toFixed(2),
        acs: `${ leader.acs }`,
        kd: leader.kd.toFixed(2),
        series: `${ leader.series }`,
      }));
  });

  /**
   * Clicar na coluna já ordenada inverte o sentido; clicar em outra começa
   * pelo sentido **útil** dela.
   *
   * Número começa decrescente — ninguém abre um ranking para ver o pior — e
   * texto começa crescente, que é a ordem alfabética que se espera de uma
   * coluna de nomes.
   */
  protected sortBy(column: IStatsColumn): void {
    if (this.sortKey() === column.key) {
      this.direction.update((current) => (current === 'desc' ? 'asc' : 'desc'));
      return;
    }

    this.sortKey.set(column.key);
    this.direction.set(column.numeric ? 'desc' : 'asc');
  }

  /**
   * O estado da ordenação para leitor de tela.
   *
   * `aria-sort` no `<th>` é o que faz a coluna ser anunciada como "ordenada,
   * decrescente" — a setinha ao lado do rótulo é invisível para quem ouve a
   * tabela.
   */
  protected ariaSort(column: IStatsColumn): 'ascending' | 'descending' | 'none' {
    if (this.sortKey() !== column.key) return 'none';

    return this.direction() === 'asc' ? 'ascending' : 'descending';
  }

  protected isSorted(column: IStatsColumn): boolean {
    return this.sortKey() === column.key;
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
