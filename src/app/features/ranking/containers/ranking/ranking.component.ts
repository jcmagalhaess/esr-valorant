import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CatalogService } from '../../../../core/data/catalog.service';
import { I18nService } from '../../../../core/i18n/i18n.service';
import { RegionFilterComponent } from '../../../../core/region-filter/region-filter.component';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { AgentAvatarComponent } from '../../../../shared/components/agent-avatar/agent-avatar.component';
import { AvatarComponent } from '../../../../shared/components/avatar/avatar.component';
import { teamLogo } from '../../../../shared/configs/assets.config';
import { IPositionMove, positionMove } from '../../../../shared/models/event.model';
import { ITeamRankingRow } from '../../../../shared/models/team.model';
import { formatDecimal, formatPercent } from '../../../../shared/utils/format-number';
import { REGION_LABEL_KEYS } from '../../../schedule/models/match.model';

/** Um jogador da tira de elenco, já pronto para o clique. */
interface IRosterChip {
  playerId: string;
  nickname: string;
  agent: string;
  role: string;
}

/** Uma linha já resolvida para o que a lista desenha. */
interface IRankingRow {
  teamId: string;
  name: string;
  short: string;
  logo: string;
  position: number;
  /** `#1`, `#2` — o `#` é do rótulo, e não concatenado no template. */
  positionLabel: string;
  move: IPositionMove;
  /** `▲ 2`, `▼ 1`, `•`. O símbolo acompanha a cor, e não a substitui. */
  moveLabel: string;
  /** O que o leitor de tela ouve: "subiu 2 posições". */
  moveText: string;
  regionLabel: string;
  winRate: string;
  rating: string;
  splitId: string;
  roster: readonly IRosterChip[];
}

/**
 * A aba Ranking: o Global Ranking de times.
 *
 * Deriva de `CatalogService.teamRanking()`, que sai dos mesmos recortes que o
 * perfil abre — clicar numa linha e ver outro aproveitamento no modal seria a
 * divergência que `players.registry` fechou do lado dos jogadores.
 *
 * A variação de posição usa `positionMove`, a mesma função do quadro de
 * posições do torneio. **Subir é diminuir o número da posição**, e essa
 * inversão é o erro clássico da coluna: ele passa despercebido porque a seta
 * continua aparecendo, só aponta para o lado errado. Escrever a conta de novo
 * aqui era exatamente como ela entraria.
 */
@Component({
  selector: 'app-ranking',
  standalone: true,
  imports: [AvatarComponent, AgentAvatarComponent, RegionFilterComponent],
  templateUrl: './ranking.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './ranking.component.scss',
})
export class RankingComponent {
  private readonly _catalog = inject(CatalogService);
  private readonly _shell = inject(ShellStateService);
  private readonly _i18n = inject(I18nService);

  protected readonly t = this._i18n.t;

  private readonly _teams: readonly ITeamRankingRow[] = this._catalog.teamRanking();

  /**
   * Região e busca do shell. A busca casa nome, sigla **e** elenco: procurar
   * por `aspas` tem que achar o time dele, senão a mesma query funciona na aba
   * Statistics e some aqui.
   */
  protected readonly rows = computed<readonly IRankingRow[]>(() => {
    const region = this._shell.region();
    const needle = this._shell.searchQuery().trim().toLowerCase();

    return this._teams
      .filter((row) => {
        if (region !== 'all' && row.region !== region) return false;
        if (needle === '') return true;

        return (
          row.team.name.toLowerCase().includes(needle) ||
          row.short.toLowerCase().includes(needle) ||
          row.roster.some((slot) => slot.nickname.toLowerCase().includes(needle))
        );
      })
      .map((row) => this._view(row));
  });

  protected readonly total = computed(() => this.rows().length);

  /** Separa "não há time" de "os filtros zeraram a lista". */
  protected readonly filteredOut = computed(
    () => this.total() === 0 && this._shell.hasActiveFilters()
  );

  /**
   * Time → perfil, **no recorte que a linha mostrou**.
   *
   * Sem o `splitId` o modal abriria no split mais recente, que é o padrão
   * certo em geral e o errado aqui: a linha anunciou um aproveitamento, e o
   * perfil tem que abrir mostrando esse.
   */
  protected openTeam(row: IRankingRow): void {
    this._shell.openTeamProfile(row.teamId, row.splitId === '' ? null : row.splitId);
  }

  /** Só o `id` sobe para o shell — a pilha de perfis é dele. */
  protected openPlayer(chip: IRosterChip): void {
    this._shell.openPlayerProfile(chip.playerId);
  }

  private _view(row: ITeamRankingRow): IRankingRow {
    const move = positionMove(row);
    const locale = this._i18n.intlLocale();

    return {
      teamId: row.team.id,
      name: row.team.name,
      short: row.short,
      logo: teamLogo(row.team.logo),
      position: row.position,
      positionLabel: `#${ row.position }`,
      move,
      moveLabel: this._moveLabel(move),
      moveText: this._moveText(move),
      regionLabel: this.t(REGION_LABEL_KEYS[row.region]),
      winRate: formatPercent(row.winRate, locale),
      rating: formatDecimal(row.rating, locale),
      splitId: row.splitId,
      roster: row.roster.map((slot) => ({
        playerId: slot.playerId,
        nickname: slot.nickname,
        agent: slot.agent,
        role: slot.role,
      })),
    };
  }

  private _moveLabel(move: IPositionMove): string {
    if (move.direction === 'up') return `▲ ${ move.amount }`;
    if (move.direction === 'down') return `▼ ${ move.amount }`;

    return '•';
  }

  /**
   * O texto que o leitor de tela ouve.
   *
   * `▲ 2` não é lido como "subiu duas posições" por leitor nenhum — na melhor
   * das hipóteses vira "triângulo preto apontando para cima, dois".
   */
  private _moveText(move: IPositionMove): string {
    if (move.direction === 'up') return this.t('ranking.move.up', { count: move.amount });
    if (move.direction === 'down') return this.t('ranking.move.down', { count: move.amount });
    if (move.direction === 'new') return this.t('ranking.move.new');

    return this.t('ranking.move.same');
  }
}
