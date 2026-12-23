import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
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
import {
  allBracketMatches,
  IEventDetail,
  IPickemScore,
  isPickable,
  isValidPick,
  pickedChampion,
  PickemPicks,
  scorePickem,
} from '../../../../shared/models/event.model';
import { formatDay } from '../../../../shared/utils/format-date';
import { EventBracketComponent } from '../../components/event-bracket/event-bracket.component';
import { EventMatchesComponent } from '../../components/event-matches/event-matches.component';
import {
  EventPickemComponent,
  IPickemChoice,
} from '../../components/event-pickem/event-pickem.component';
import { EventStandingsComponent } from '../../components/event-standings/event-standings.component';
import { EventStatsComponent } from '../../components/event-stats/event-stats.component';
import { PickemService } from '../../data/pickem.service';

/**
 * Abas internas da tela, e não as do Host.
 *
 * Pelo contrato, `activeTab` pertence ao Host — mas isso vale para a navegação
 * principal do jogo. Trocar de "Visão Geral" para "Chaveamento" dentro de um
 * torneio é estado de um componente: empurrá-lo para a URL do Host encheria o
 * histórico de cliques internos e faria o botão voltar do navegador percorrer
 * abas em vez de telas.
 */
const TABS: readonly ITabItem[] = [
  { id: 'overview', labelKey: 'event.tabs.overview' },
  { id: 'matches', labelKey: 'event.tabs.matches' },
  { id: 'standings', labelKey: 'event.tabs.standings' },
  { id: 'bracket', labelKey: 'event.tabs.bracket' },
  { id: 'stats', labelKey: 'event.tabs.stats' },
  { id: 'pickem', labelKey: 'glossary.pickem' },
];

/** Resultado da última tentativa de salvar — o botão precisa dizer o que houve. */
type SaveState = 'idle' | 'saved' | 'failed';

/**
 * Detalhe do torneio: cabeçalho, times, chaveamento e Pick'em.
 *
 * Tela cheia, e não modal como jogador e time. A razão é o chaveamento: uma
 * chave de 16 tem oito confrontos na primeira coluna e não cabe numa camada de
 * 60rem sem virar scroll dentro de scroll.
 */
@Component({
  selector: 'app-event-detail',
  standalone: true,
  imports: [
    RouterLink,
    AvatarComponent,
    TabNavComponent,
    EventBracketComponent,
    EventMatchesComponent,
    EventPickemComponent,
    EventStandingsComponent,
    EventStatsComponent,
  ],
  templateUrl: './event-detail.component.html',
  styleUrl: './event-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventDetailComponent {
  private readonly _route = inject(ActivatedRoute);
  private readonly _catalog = inject(CatalogService);
  private readonly _clock = inject(ClockService);
  private readonly _shell = inject(ShellStateService);
  private readonly _pickem = inject(PickemService);
  private readonly _i18n = inject(I18nService);

  protected readonly t = this._i18n.t;

  private readonly _params = toSignal(this._route.paramMap, {
    initialValue: this._route.snapshot.paramMap,
  });

  protected readonly tabs = TABS;

  protected readonly activeTab = signal(TABS[0].id);

  /**
   * Um chaveamento é spoiler **por construção**: o time que aparece na
   * semifinal venceu a quarta, e nenhum recorte de placar esconde isso.
   *
   * Por isso aqui não se finge proteção parcial — com Sem Spoilers ligado a
   * chave inteira fica atrás de um aviso, e quem quiser ver pede para ver.
   * Mostrar a chave sem os números daria a falsa sensação de estar protegido
   * enquanto o essencial já vazou.
   */
  protected readonly spoilerFree = this._shell.spoilerFree;

  /**
   * Revelação pontual: vale para esta visita e **não** desliga a preferência.
   *
   * Escrever no `spoilerFree` daqui faria um clique em "mostrar mesmo assim"
   * apagar a configuração para a agenda inteira — o mesmo dano que o
   * `clearFilters` evita ao não mexer no modo.
   */
  protected readonly revealed = signal(false);

  protected readonly hideResults = computed(() => this.spoilerFree() && !this.revealed());

  /**
   * `null` quando o id não casa com nada — link velho ou URL digitada à mão. A
   * tela mostra "torneio não encontrado" em vez de 404, mesma política do
   * `:filter` desconhecido.
   */
  protected readonly event = computed<IEventDetail | null>(() =>
    this._catalog.event(this._params().get('id') ?? '')
  );

  /**
   * Palpites do torneio aberto. `linkedSignal` e não `signal` + `effect`:
   * trocar de torneio precisa **recarregar** os palpites, e um signal comum
   * carregaria os do primeiro evento para dentro do segundo — gravando, na
   * chave do segundo, palpites que nunca foram feitos nele.
   */
  protected readonly picks = linkedSignal<IEventDetail | null, PickemPicks>({
    source: this.event,
    computation: (event) => (event === null ? {} : this._pickem.load(event)),
  });

  protected readonly score = computed<IPickemScore | null>(() => {
    const event = this.event();

    return event === null ? null : scorePickem(event, this.picks());
  });

  protected readonly saveState = signal<SaveState>('idle');

  /**
   * O campeão palpitado — o time escolhido na decisão.
   *
   * Sai de `pickedChampion`, que revalida o palpite contra os dois lados do
   * confronto: o palpite vem do `localStorage`, que federado é o **do Host** e
   * aceita escrita de qualquer script da página. Sem a revalidação, um id
   * forjado viraria nome e logo no resumo.
   */
  protected readonly champion = computed(() => {
    const event = this.event();

    return event === null ? null : pickedChampion(event, this.picks());
  });

  protected readonly logo = computed(() => {
    const event = this.event();

    return event === null ? '' : eventLogo(event.logo);
  });

  /**
   * `21 Aug – 25 Aug`, no fuso do relógio único.
   *
   * Data vazia é dado legítimo aqui: torneio sem calendário publicado existe no
   * fixture. Devolver string vazia esconde a linha inteira, em vez de escrever
   * `-- – --` no cabeçalho.
   */
  protected readonly period = computed(() => {
    const event = this.event();

    if (event === null) return '';

    const timezone = this._clock.timezone();
    const locale = this._i18n.intlLocale();
    const start = event.startDate === '' ? '' : formatDay(event.startDate, locale, timezone);
    const end = event.endDate === '' ? '' : formatDay(event.endDate, locale, timezone);

    if (start === '') return end;
    if (end === '' || end === start) return start;

    return `${ start } – ${ end }`;
  });

  /**
   * Volta para a agenda a partir da raiz do remote.
   *
   * `['..','..','schedule']` parecia certo e não é: o `..` sobe um segmento e
   * para no teto da rota, então o segundo sairia literal na URL e o link
   * morreria calado.
   */
  protected readonly scheduleLink = ['schedule'];

  protected readonly remoteRoot = inject(REMOTE_ROOT_ROUTE);

  protected readonly teamLogo = teamLogo;

  /**
   * `1st` / `1º` / `1.º`.
   *
   * O sufixo é gramática do idioma, e por isso sai do dicionário por
   * `Intl.PluralRules` com `type: 'ordinal'` — e não de um `º` colado no
   * template, que só está certo em dois dos três.
   */
  protected placement(position: number): string {
    return this.t(
      'event.overview.placement',
      { count: position },
      { plural: 'ordinal' }
    );
  }

  protected selectTab(id: string): void {
    this.activeTab.set(id);
  }

  /** Torneio → Time abre o perfil em camada; a tela do torneio continua atrás. */
  protected openTeam(id: string): void {
    this._shell.openTeamProfile(id);
  }

  /** Torneio → Jogador, a partir da tabela de líderes. Só o `id` sobe para o shell. */
  protected openPlayer(id: string): void {
    this._shell.openPlayerProfile(id);
  }

  /** Revela nesta visita, sem tocar na preferência global. */
  protected reveal(): void {
    this.revealed.set(true);
  }

  /**
   * Clicar no time já escolhido **desfaz** o palpite.
   *
   * Sem o toggle não há como desmarcar: o Pick'em não tem botão de limpar, e
   * quem errou o clique ficaria preso ao primeiro palpite até o confronto
   * começar.
   *
   * A revalidação aqui repete o que o `disabled` do botão já faz, de propósito:
   * o DOM é do cliente, e um `disabled` removido pelo console não pode virar
   * palpite gravado numa partida ao vivo. A trava de verdade continua sendo do
   * servidor, quando existir.
   */
  protected choose(choice: IPickemChoice): void {
    const event = this.event();

    if (event === null) return;

    const match = allBracketMatches(event).find((entry) => entry.id === choice.matchId);

    if (match === undefined) return;
    if (!isPickable(match) || !isValidPick(match, choice.teamId)) return;

    // Qualquer mudança invalida o "salvo" anterior: manter o aviso na tela
    // diria que um palpite novo já está no disco quando ele não está.
    this.saveState.set('idle');

    this.picks.update((current) => {
      const next: Record<string, string> = { ...current };

      if (next[choice.matchId] === choice.teamId) delete next[choice.matchId];
      else next[choice.matchId] = choice.teamId;

      return next;
    });
  }

  protected save(): void {
    const event = this.event();

    if (event === null) return;

    this.saveState.set(this._pickem.save(event, this.picks()) ? 'saved' : 'failed');
  }
}
