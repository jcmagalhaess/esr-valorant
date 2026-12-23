import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { Router } from '@angular/router';
import { REMOTE_ROOT_ROUTE } from '../layout/remote-root-route';
import { REGION_LABEL_KEYS } from '../../features/schedule/models/match.model';
import { AgentAvatarComponent } from '../../shared/components/agent-avatar/agent-avatar.component';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';
import { ModalShellComponent } from '../../shared/components/modal-shell/modal-shell.component';
import { TrophyShelfComponent } from '../../shared/components/trophy-shelf/trophy-shelf.component';
import { teamLogo } from '../../shared/configs/assets.config';
import {
  IMapStat,
  IRosterSlot,
  ITeamRecentMatch,
  resolveSplit,
} from '../../shared/models/team.model';
import { formatDay } from '../../shared/utils/format-date';
import { formatDecimal, formatPercent } from '../../shared/utils/format-number';
import { CatalogService } from '../data/catalog.service';
import { ValorantAssetsService } from '../data/valorant-assets.service';
import { I18nService } from '../i18n/i18n.service';
import { ClockService } from '../state/clock.service';
import { ShellStateService } from '../state/shell-state.service';

/**
 * Perfil do time em camada sobre a tela.
 *
 * Modal, e não rota: abrir um time não deve mexer na URL do Host. Quando ele
 * virar deep link, o caminho é `actions.navigate()` do contrato, com segmentos
 * seguros — nunca um `navigateByUrl` absoluto, que escaparia do mount point.
 *
 * Recebe o **id**, e não o objeto já montado: assim o modal continua abrindo a
 * partir de qualquer lugar que conheça um `teamId` (composição, transferência,
 * oponente de uma partida recente) sem que cada chamador precise saber montar
 * um `ITeamDetail`. Quem resolve é o `CatalogService`, que é a emenda com a API.
 */
@Component({
  selector: 'val-team-profile',
  standalone: true,
  imports: [ModalShellComponent, AvatarComponent, AgentAvatarComponent, TrophyShelfComponent],
  templateUrl: './team-profile.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './team-profile.component.scss',
})
export class TeamProfileComponent {
  private readonly _catalog = inject(CatalogService);
  private readonly _shell = inject(ShellStateService);
  private readonly _clock = inject(ClockService);
  private readonly _router = inject(Router);
  private readonly _assets = inject(ValorantAssetsService);
  private readonly _i18n = inject(I18nService);

  public readonly t = this._i18n.t;

  /**
   * A rota **raiz do remote**, e não a tela que está no outlet.
   *
   * Este componente é filho do template do `LayoutComponent`, que é o
   * componente da rota `''` — então o `ActivatedRoute` que chega aqui é o do
   * mount point, qualquer que seja a tela aberta atrás do modal. É isso que
   * torna `['schedule', 'match', id]` relativo ao jogo: com um caminho
   * absoluto, o Host navegaria para fora do Valorant.
   */
  private readonly _route = inject(REMOTE_ROOT_ROUTE);

  public readonly teamId = input.required<string>();

  /** Split pedido por quem abriu o modal. `null` abre no mais recente. */
  public readonly splitId = input<string | null>(null);

  public readonly canGoBack = input(false);

  public readonly close = output<void>();
  public readonly back = output<void>();

  /**
   * O split escolhido no dropdown — estado **local**, que não volta para a
   * pilha de perfis: trocar de recorte não é navegar.
   *
   * `linkedSignal` e não `signal`, porque a camada reaproveita a instância:
   * clicar no oponente troca só o `teamId` do mesmo componente. Com um signal
   * comum, a escolha feita no time anterior sobreviveria à troca e ignoraria o
   * `splitId` que o novo time pediu. Atrelado ao `teamId`, ele volta a `null`
   * — isto é, "o que o chamador pediu" — a cada time novo.
   */
  private readonly _selected = linkedSignal<string, string | null>({
    source: this.teamId,
    computation: () => null,
  });

  /** `null` quando o id não casa com nada: link velho abre "não encontrado", não 404. */
  public readonly team = computed(() => this._catalog.team(this.teamId()));

  /**
   * Escolha local primeiro, pedido do chamador depois.
   *
   * `resolveSplit` degrada para o recorte mais recente quando o id não casa —
   * mesma política do `:filter` desconhecido, e o que faz um link velho para um
   * split aposentado abrir o time no estado atual em vez de uma tela de erro.
   */
  public readonly split = computed(() => {
    const team = this.team();

    if (team === null) return null;

    return resolveSplit(team, this._selected() ?? this.splitId());
  });

  public readonly label = computed(() => {
    const team = this.team();

    return team === null
      ? this.t('profile.team.missing')
      : this.t('common.profileTitle', { name: team.name });
  });

  public readonly logo = computed(() => {
    const team = this.team();

    return team === null ? '' : teamLogo(team.logo);
  });

  public readonly region = computed(() => {
    const team = this.team();

    return team === null ? '' : this.t(REGION_LABEL_KEYS[team.region]);
  });

  /**
   * Id do `<select>` derivado do time, para casar com o `<label for>`.
   *
   * Federado, este DOM divide o documento com o Host: um id fixo como
   * `split` tem chance real de colidir com algum campo da topbar, e um
   * `for` que aponta para o controle errado é pior que nenhum.
   */
  public readonly selectId = computed(() => `val-team-split-${ this.teamId() }`);

  /**
   * Resultado e placar de partida passada são spoiler, e a preferência é
   * global — o modal não pode ser a porta dos fundos por onde o placar que a
   * grade escondeu aparece. Quando está ligada, nem o número nem a cor de
   * vitória entram no DOM.
   */
  public readonly spoilerFree = this._shell.spoilerFree;

  public readonly teamLogo = teamLogo;

  public rating(slot: IRosterSlot): string {
    return formatDecimal(slot.rating, this._i18n.intlLocale());
  }

  /** `71%` / `71 %` — o espaço antes do sinal é convenção do espanhol. */
  public winRate(value: number): string {
    return formatPercent(value, this._i18n.intlLocale());
  }

  /**
   * A largura do trilho não chega a leitor de tela, e "Ascent 71%" sozinho não
   * diz do que é o percentual.
   */
  public mapAria(map: IMapStat): string {
    return this.t('profile.team.mapAria', {
      map: map.map,
      rate: this.winRate(map.winRate),
      played: this.playedLabel(map),
    });
  }

  /** Arte oficial do mapa. Vazia enquanto a API não respondeu — e aí fica só o nome. */
  public mapIcon(map: IMapStat): string {
    return this._assets.getMapIcon(map.map);
  }

  public playedLabel(map: IMapStat): string {
    return this.t('profile.team.played', { count: map.played });
  }

  public day(match: ITeamRecentMatch): string {
    return formatDay(match.date, this._i18n.intlLocale(), this._clock.timezone());
  }

  /** `V`/`D` em pt-BR e es, `W`/`L` em en — a inicial é a da palavra. */
  public resultOf(match: ITeamRecentMatch): string {
    return this.t(match.result === 'win' ? 'common.result.win' : 'common.result.loss');
  }

  /** Troca de recorte. Id desconhecido cai no mais recente, via `resolveSplit`. */
  public onSplitChange(event: Event): void {
    this._selected.set((event.target as HTMLSelectElement).value);
  }

  /** Time → Jogador: é o que torna os perfis navegáveis entre si. */
  public openPlayer(slot: IRosterSlot): void {
    this._shell.openPlayerProfile(slot.playerId);
  }

  /** Time → Time. A pilha guarda o caminho de volta; o botão de voltar o desfaz. */
  public openTeam(id: string): void {
    this._shell.openTeamProfile(id);
  }

  /**
   * Linha de partida recente → Match Center.
   *
   * Segmentos relativos à raiz do remote, nunca `/schedule/...`: o caminho
   * absoluto funciona rodando sozinho e, dentro do Host, navega para fora do
   * jogo. Fechar a camada faz parte da ação — deixar o modal aberto sobre a
   * tela nova esconderia justamente o que se pediu para ver.
   */
  public openMatch(matchId: string): void {
    void this._router.navigate(['schedule', 'match', matchId], { relativeTo: this._route });
    this.close.emit();
  }

  /**
   * Leva time e split para a tela de comparação.
   *
   * Query params, e não segmentos: a tela compara um conjunto de lines, e o
   * conjunto cresce (`teams=a,b`). Quando o contrato com o Host entrar, isto
   * vira `actions.setActiveTab('compare')` seguido de `actions.navigate` —
   * `activeTab` pertence ao Host (regra 4), e uma navegação feita só pelo
   * `Router` daqui deixaria a aba do Host apontando para a tela anterior.
   */
  public openCompare(): void {
    const team = this.team();
    const split = this.split();

    if (team === null || split === null) return;

    void this._router.navigate(['compare'], {
      relativeTo: this._route,
      queryParams: { teams: team.id, split: split.id },
    });

    this.close.emit();
  }
}
