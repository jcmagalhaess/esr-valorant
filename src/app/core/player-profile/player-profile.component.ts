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
import { AgentAvatarComponent } from '../../shared/components/agent-avatar/agent-avatar.component';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';
import { ModalShellComponent } from '../../shared/components/modal-shell/modal-shell.component';
import { StatBarComponent } from '../../shared/components/stat-bar/stat-bar.component';
import { ITabItem, TabNavComponent } from '../../shared/components/tab-nav/tab-nav.component';
import { TrophyShelfComponent } from '../../shared/components/trophy-shelf/trophy-shelf.component';
import { teamLogo } from '../../shared/configs/assets.config';
import { ICareerEntry, IPlayerRecentMatch } from '../../shared/models/player.model';
import { toStatBars } from '../../shared/models/stats.model';
import { formatDay } from '../../shared/utils/format-date';
import { formatDecimal } from '../../shared/utils/format-number';
import { CatalogService } from '../data/catalog.service';
import { I18nService } from '../i18n/i18n.service';
import { ClockService } from '../state/clock.service';
import { ShellStateService } from '../state/shell-state.service';

/**
 * Abas **internas** do perfil, e não as do Host.
 *
 * Fora do componente porque a lista é constante: dentro da classe ela seria
 * recriada a cada instância e quebraria a identidade que o `@for` rastreia.
 */
const TABS: readonly ITabItem[] = [
  { id: 'overview', labelKey: 'profile.player.tabs.overview' },
  { id: 'recent', labelKey: 'profile.player.tabs.recent' },
  { id: 'career', labelKey: 'profile.player.tabs.career' },
];

/** Uma informação curta do cabeçalho: país, idade, agente. */
interface IFact {
  label: string;
  value: string;
}

/**
 * Perfil do jogador em camada sobre a tela.
 *
 * Modal, e não rota: abrir um perfil não deve mexer na URL do Host. Quando ele
 * virar deep link, o caminho é `actions.navigate()` do contrato, com segmentos
 * seguros — nunca um `navigateByUrl` absoluto, que escaparia do mount point.
 *
 * Recebe o **id**, e não o perfil pronto: assim qualquer lugar que conheça um
 * `playerId` — composição, carrossel de transferências, ranking semanal —
 * abre o modal sem ter que montar um `IPlayerDetail`. Quem resolve é o
 * `CatalogService`, que é a emenda com a API.
 */
@Component({
  selector: 'val-player-profile',
  standalone: true,
  imports: [
    ModalShellComponent,
    AvatarComponent,
    AgentAvatarComponent,
    TrophyShelfComponent,
    TabNavComponent,
    StatBarComponent,
  ],
  templateUrl: './player-profile.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './player-profile.component.scss',
})
export class PlayerProfileComponent {
  private readonly _catalog = inject(CatalogService);
  private readonly _shell = inject(ShellStateService);
  private readonly _clock = inject(ClockService);
  private readonly _router = inject(Router);
  private readonly _i18n = inject(I18nService);

  public readonly t = this._i18n.t;

  /**
   * A rota **raiz do remote**, e não a tela que está no outlet.
   *
   * Este componente é filho do template do `LayoutComponent`, que é o
   * componente da rota `''` — logo o `ActivatedRoute` que chega por DI é o do
   * mount point, qualquer que seja a tela aberta atrás da camada. É o que
   * torna `['schedule', 'match', id]` relativo ao jogo.
   *
   * Descartado `_route.root.firstChild`: federado, a raiz do `Router` é a do
   * **Host**, e o primeiro filho dela é uma rota do Host, não deste remote —
   * navegar relativo a ela sairia do Valorant sem erro nenhum.
   */
  private readonly _route = inject(REMOTE_ROOT_ROUTE);

  public readonly playerId = input.required<string>();

  public readonly canGoBack = input(false);

  public readonly close = output<void>();
  public readonly back = output<void>();

  /** `null` quando o id não casa com nada: link velho abre "não encontrado", não 404. */
  public readonly player = computed(() => this._catalog.player(this.playerId()));

  /**
   * Aba aberta. Estado **local**: "Visão Geral / Recentes / Carreira" é
   * navegação dentro de um modal, não a `activeTab` do Host — pôr isso na URL
   * encheria o histórico de cliques que ninguém quer desfazer.
   *
   * `linkedSignal` e não `signal`, porque a camada reaproveita a instância:
   * Jogador → Time → Jogador troca só o `playerId`. Com um signal comum, abrir
   * o segundo jogador cairia na aba onde o primeiro parou.
   */
  public readonly tab = linkedSignal<string, string>({
    source: this.playerId,
    computation: () => TABS[0].id,
  });

  public readonly tabs = TABS;

  public readonly label = computed(() => {
    const player = this.player();

    return player === null
      ? this.t('profile.player.missing')
      : this.t('common.profileTitle', { name: player.nickname });
  });

  /** Rating 2.1 do cabeçalho — o número que define o jogador de relance. */
  public readonly rating = computed(() => {
    const player = this.player();

    return player === null ? '' : formatDecimal(player.stats.rating, this._i18n.intlLocale());
  });

  /**
   * As seis barras na ordem do HLTV. A escala e a inversão do DPR moram em
   * `toStatBars`; aqui só se escolhe de quem são os números.
   */
  public readonly statBars = computed(() => {
    const player = this.player();

    return player === null ? [] : toStatBars(player.stats, this._i18n.intlLocale());
  });

  /**
   * Só o que existe.
   *
   * O perfil derivado de uma composição conhece agente e time, mas não país
   * nem idade. Mostrar "0 anos" ou um país em branco não é dado faltando com
   * honestidade: é um perfil que mente. Ausente é ausente.
   */
  public readonly facts = computed<IFact[]>(() => {
    const player = this.player();

    if (player === null) return [];

    const facts: IFact[] = [];

    // Sem "Região" aqui: região é do **clube**, e o clube já está no cabeçalho
    // do perfil, clicável. Escrevê-la como fato da pessoa dizia que um
    // brasileiro na FNATIC é "EMEA" — e mudava sozinho na primeira
    // transferência, sem nada sobre ele ter mudado.
    if (player.country !== '') {
      facts.push({ label: this.t('profile.player.facts.country'), value: player.country });
    }

    if (player.age > 0) {
      facts.push({
        label: this.t('profile.player.facts.age'),
        value: this.t('profile.player.facts.ageValue', { count: player.age }),
      });
    }

    // O nome do agente vem do dado — e, com a API, já traduzido pelo `language=`.
    if (player.agent !== '') {
      facts.push({ label: this.t('profile.player.facts.agent'), value: player.agent });
    }

    return facts;
  });

  /**
   * Resultado e placar de partida passada são spoiler, e a preferência é
   * global — o modal não pode ser a porta dos fundos por onde aparece o placar
   * que a grade escondeu. Ligada, nem o número nem a cor de vitória entram no
   * DOM.
   */
  public readonly spoilerFree = this._shell.spoilerFree;

  public readonly teamLogo = teamLogo;

  public ratingOf(match: IPlayerRecentMatch): string {
    return formatDecimal(match.rating, this._i18n.intlLocale());
  }

  /** `V`/`D` em pt-BR e es, `W`/`L` em en — a inicial é a da palavra. */
  public resultOf(match: IPlayerRecentMatch): string {
    return this.t(match.result === 'win' ? 'common.result.win' : 'common.result.loss');
  }

  /**
   * Data vazia some em vez de virar `--`.
   *
   * Os perfis derivados da agenda não guardam a data da partida, e uma coluna
   * inteira de travessões só ocuparia a largura que o nome do mapa precisa.
   */
  public day(match: IPlayerRecentMatch): string {
    return match.date === ''
      ? ''
      : formatDay(match.date, this._i18n.intlLocale(), this._clock.timezone());
  }

  /** `2023 – atual` enquanto é o time de hoje: o fixture não chuta um ano de saída. */
  public years(entry: ICareerEntry): string {
    return `${ entry.from } – ${ entry.to ?? this.t('profile.player.present') }`;
  }

  /** Jogador → Time: é o que torna os perfis navegáveis entre si. */
  public openTeam(id: string): void {
    this._shell.openTeamProfile(id);
  }

  /**
   * Linha de partida recente → Match Center.
   *
   * Segmentos relativos à raiz do remote, nunca `/schedule/...`: o caminho
   * absoluto funciona rodando sozinho e, dentro do Host, navega para fora do
   * jogo. Fechar a camada faz parte da ação — um modal deixado aberto sobre a
   * tela nova esconderia justamente o que se pediu para ver.
   */
  public openMatch(matchId: string): void {
    void this._router.navigate(['schedule', 'match', matchId], { relativeTo: this._route });
    this.close.emit();
  }
}
