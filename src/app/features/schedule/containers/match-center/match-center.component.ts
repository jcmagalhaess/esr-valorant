import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CatalogService } from '../../../../core/data/catalog.service';
import { I18nService } from '../../../../core/i18n/i18n.service';
import { REMOTE_ROOT_ROUTE } from '../../../../core/layout/remote-root-route';
import { ClockService } from '../../../../core/state/clock.service';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { AvatarComponent } from '../../../../shared/components/avatar/avatar.component';
import { ITabItem, TabNavComponent } from '../../../../shared/components/tab-nav/tab-nav.component';
import { eventLogo, teamLogo } from '../../../../shared/configs/assets.config';
import { formatDateTime } from '../../../../shared/utils/format-date';
import { CountdownComponent } from '../../components/countdown/countdown.component';
import { MatchH2hComponent } from '../../components/match-h2h/match-h2h.component';
import { MatchMapsComponent } from '../../components/match-maps/match-maps.component';
import { MatchRosterComponent } from '../../components/match-roster/match-roster.component';
import { MatchScoreboardComponent } from '../../components/match-scoreboard/match-scoreboard.component';
import { MatchVetoComponent } from '../../components/match-veto/match-veto.component';
import { IAgentPick, IMatchDetail } from '../../models/match-detail.model';
import { IMatchPlayer } from '../../models/match.model';

/** `id` na agenda, `playerId` no detalhe: o mesmo valor com dois nomes. */
function toLineup(roster: readonly IMatchPlayer[] | undefined): IAgentPick[] {
  return (roster ?? []).map((player) => ({
    playerId: player.id,
    nickname: player.nickname,
    agent: player.agent,
    agentAvatar: player.agentAvatar,
  }));
}

/**
 * Abas internas desta tela.
 *
 * Não são as abas do Host: pelo contrato, `activeTab` pertence ao Host e o
 * remote só pede a troca por `setActiveTab`. Alternar entre veto, scoreboard e
 * retrospecto é estado de um componente — pôr isso na URL encheria o histórico
 * de navegação do jogador com cliques dentro de uma única partida.
 */
const TABS: readonly ITabItem[] = [
  { id: 'overview', labelKey: 'match.center.tabs.overview' },
  { id: 'scoreboard', labelKey: 'match.center.tabs.scoreboard' },
  { id: 'h2h', labelKey: 'match.center.tabs.h2h' },
];

/** O estado em si não é spoiler; o placar é. */
const STATUS_KEYS: Record<string, string> = {
  live: 'match.center.status.live',
  finished: 'match.center.status.finished',
  upcoming: 'match.center.status.upcoming',
};

/**
 * Match Center: a partida em tela cheia.
 *
 * Tela, e não modal — por isso tem rota (`schedule/match/:id`) e é o destino do
 * botão do accordion da agenda. Os perfis de jogador e de time continuam
 * abrindo em camada por cima daqui, via `ShellStateService`.
 */
@Component({
  selector: 'app-match-center',
  standalone: true,
  imports: [
    RouterLink,
    AvatarComponent,
    TabNavComponent,
    CountdownComponent,
    MatchRosterComponent,
    MatchVetoComponent,
    MatchMapsComponent,
    MatchScoreboardComponent,
    MatchH2hComponent,
  ],
  templateUrl: './match-center.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './match-center.component.scss',
})
export class MatchCenterComponent {
  private readonly _route = inject(ActivatedRoute);
  private readonly _shell = inject(ShellStateService);
  private readonly _clock = inject(ClockService);
  private readonly _catalog = inject(CatalogService);
  private readonly _i18n = inject(I18nService);

  public readonly t = this._i18n.t;

  private readonly _params = toSignal(this._route.paramMap, {
    initialValue: this._route.snapshot.paramMap,
  });

  private readonly _tab = signal<string>(TABS[0].id);

  public readonly tabs = TABS;

  public readonly tab = this._tab.asReadonly();

  /**
   * `null` quando o id não casa com nada — link velho ou URL digitada à mão.
   * A tela mostra "não encontrada" em vez de quebrar, mesma política do
   * `:filter` desconhecido.
   *
   * O dado vem do `CatalogService`, e não de um `find` no fixture: quando o
   * endpoint de detalhe existir, muda o miolo do serviço e esta tela não é
   * tocada.
   */
  public readonly match = computed<IMatchDetail | null>(() => {
    const id = this._params().get('id');

    return id === null ? null : this._catalog.match(id);
  });

  public readonly spoilerFree = this._shell.spoilerFree;

  /**
   * O elenco da **série**, no formato que a tira de composição aceita.
   *
   * O `id` do jogador na agenda e o `playerId` do detalhe são o mesmo valor
   * com nomes diferentes; converter aqui é o que permite a mesma tira servir
   * ao elenco da série e à escalação de um mapa, sem dois componentes.
   */
  public readonly lineup1 = computed<IAgentPick[]>(() => toLineup(this.match()?.team1.roster));

  public readonly lineup2 = computed<IAgentPick[]>(() => toLineup(this.match()?.team2.roster));

  public readonly isUpcoming = computed(() => this.match()?.status === 'upcoming');

  /**
   * Quando isto é falso o placar **não é renderizado**, e não apenas escondido
   * por CSS.
   *
   * `display: none` deixaria o número no documento, ao alcance de quem abre o
   * inspetor, copia o texto da página ou navega por leitor de tela. Mesma
   * política do card da agenda — e, nesta tela, estendida a tudo que entrega o
   * resultado tão bem quanto o placar: o 2-0 dos mapas, a tabela de abates e o
   * retrospecto. Esses três são cortados no template por `spoilerFree()`
   * direto, porque partida futura já chega com as listas vazias e cai no
   * estado vazio de cada bloco, sem precisar do `isUpcoming` aqui.
   */
  public readonly showResult = computed(
    () => this.match() !== null && !this.isUpcoming() && !this.spoilerFree()
  );

  /** O retrospecto é spoiler dos **outros** jogos, então não depende do estado deste. */
  public readonly showHistory = computed(() => !this.spoilerFree());

  public readonly teamLogo = teamLogo;
  public readonly eventLogo = eventLogo;

  protected readonly remoteRoot = inject(REMOTE_ROOT_ROUTE);

  /**
   * Volta para a agenda a partir da raiz do remote.
   *
   * Era `routerLink=".."`, que **não** funcionava: a partir de
   * `schedule/match/:id` o `..` sobe um segmento só e produz
   * `/schedule/match`, que não casa com rota nenhuma. O link parecia certo em
   * review e morria calado em runtime.
   */
  protected readonly scheduleLink = ['schedule'];

  public readonly when = computed(() => {
    const match = this.match();

    if (!match) return '';

    return formatDateTime(match.date, this._i18n.intlLocale(), this._clock.timezone());
  });

  /** "Melhor de 3" — o formato muda o que o veto e a lista de mapas significam. */
  public readonly bestOfLabel = computed(() => {
    const match = this.match();

    return match === null ? '' : this.t('glossary.bestOfLong', { count: match.bestOf });
  });

  /**
   * `Object.hasOwn` antes de indexar: `IMatch` é o único tipo do remote que não
   * passa por adapter, e um `status` fora da união alcançaria propriedade
   * herdada — a mesma armadilha que o card da agenda já fecha.
   */
  public readonly statusLabel = computed(() => {
    const match = this.match();

    if (match === null) return '';

    return Object.hasOwn(STATUS_KEYS, match.status) ? this.t(STATUS_KEYS[match.status]) : '';
  });

  /** Troca de aba só para um `id` da lista: o `tablist` não emite outra coisa. */
  public selectTab(id: string): void {
    if (TABS.some((tab) => tab.id === id)) this._tab.set(id);
  }

  public openTeam(id: string): void {
    this._shell.openTeamProfile(id);
  }
}
