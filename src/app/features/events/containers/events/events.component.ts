import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogService } from '../../../../core/data/catalog.service';
import { I18nService } from '../../../../core/i18n/i18n.service';
import { REMOTE_ROOT_ROUTE } from '../../../../core/layout/remote-root-route';
import { ClockService } from '../../../../core/state/clock.service';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { AvatarComponent } from '../../../../shared/components/avatar/avatar.component';
import { eventLogo } from '../../../../shared/configs/assets.config';
import {
  EVENT_STATUS_FILTER_LABEL_KEYS,
  EVENT_STATUS_FILTERS,
  EVENT_STATUS_LABEL_KEYS,
  EventStatus,
  EventStatusFilter,
  eventStatus,
  IEventSummary,
  isKnownDate,
} from '../../../../shared/models/event.model';
import { formatDay } from '../../../../shared/utils/format-date';

/** Um torneio como o card o desenha — tudo já resolvido, nada formatado no template. */
interface IEventCard {
  id: string;
  name: string;
  logo: string;
  status: EventStatus;
  statusLabel: string;
  /** `01 Aug – 25 Aug`, ou `Data a confirmar` quando o calendário não saiu. */
  period: string;
  location: string;
  region: string;
  prizePool: string;
  teams: string;
  /** `string[]` e não `readonly`: é o que o `routerLink` aceita. */
  link: string[];
}

/**
 * Granularidade do relógio para **esta** tela.
 *
 * O estado de um torneio muda na virada de um dia, não a cada segundo. Ler
 * `now()` direto faria a lista inteira ser remontada 60 vezes por minuto para
 * produzir exatamente os mesmos cinco cards; o balde de um minuto mantém a
 * tela viva (um torneio que começa enquanto a aba está aberta vira "Em
 * andamento" sozinho) sem o trabalho desperdiçado.
 */
const MINUTE = 60_000;

/**
 * A aba Eventos: grade de torneios com filtro por estado.
 *
 * O estado sai do calendário e do relógio único (`eventStatus`), e não de um
 * campo gravado na origem — ver a função, no modelo, para o porquê.
 *
 * **Não há filtro por região aqui**, e é decisão, não esquecimento: a região de
 * um torneio é texto editorial (`Internacional`, `Americas`) e não a
 * `MatchRegion` fechada que os chips do shell escrevem. Um major internacional
 * não é nenhuma das quatro, e ele sumiria da lista no primeiro clique em
 * qualquer chip — um filtro que esconde justamente o torneio mais importante.
 * A região continua visível no card, como texto.
 */
@Component({
  selector: 'app-events',
  standalone: true,
  imports: [RouterLink, AvatarComponent],
  templateUrl: './events.component.html',
  styleUrl: './events.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventsComponent {
  private readonly _catalog = inject(CatalogService);
  private readonly _clock = inject(ClockService);
  private readonly _shell = inject(ShellStateService);
  private readonly _i18n = inject(I18nService);

  protected readonly remoteRoot = inject(REMOTE_ROOT_ROUTE);

  protected readonly t = this._i18n.t;

  protected readonly filters = EVENT_STATUS_FILTERS;
  protected readonly filterLabelKeys = EVENT_STATUS_FILTER_LABEL_KEYS;

  protected readonly status = signal<EventStatusFilter>('all');

  private readonly _events: readonly IEventSummary[] = this._catalog.events();

  private readonly _minute = computed(() => Math.floor(this._clock.now().getTime() / MINUTE));

  /** Os torneios que casam com a busca do shell, cada um já com estado e rótulos. */
  private readonly _searched = computed<readonly IEventCard[]>(() => {
    const now = new Date(this._minute() * MINUTE);
    const timezone = this._clock.timezone();
    const locale = this._i18n.intlLocale();
    // `includes` em minúsculas, e não `RegExp`: a query vem do campo de busca, e
    // metacaractere digitado ali (`(`, `*`, `[`) viraria um padrão inválido — ou,
    // pior, um catastrófico. Mesma política de `searchMatches`.
    const needle = this._shell.searchQuery().trim().toLowerCase();

    return this._events
      .filter(
        (event) =>
          needle === '' ||
          event.name.toLowerCase().includes(needle) ||
          event.location.toLowerCase().includes(needle) ||
          event.region.toLowerCase().includes(needle)
      )
      .map((event) => this._card(event, now, locale, timezone));
  });

  /**
   * Quantos torneios cada chip mostra.
   *
   * Contados sobre a lista **já buscada**, e não sobre o catálogo inteiro: um
   * `Finalizado 3` ao lado de uma grade vazia, porque a busca cortou os três,
   * é pior do que não ter número nenhum.
   */
  protected readonly counts = computed<Record<EventStatusFilter, number>>(() => {
    const cards = this._searched();
    const tally: Record<EventStatusFilter, number> = {
      all: cards.length,
      live: 0,
      upcoming: 0,
      finished: 0,
    };

    for (const card of cards) tally[card.status] += 1;

    return tally;
  });

  protected readonly cards = computed<readonly IEventCard[]>(() => {
    const status = this.status();

    return status === 'all'
      ? this._searched()
      : this._searched().filter((card) => card.status === status);
  });

  /** Separa "não há torneio neste estado" de "a busca zerou a lista". */
  protected readonly filteredOut = computed(
    () => this.cards().length === 0 && this._shell.searchQuery().length > 0
  );

  protected select(status: EventStatusFilter): void {
    this.status.set(status);
  }

  protected isSelected(status: EventStatusFilter): boolean {
    return this.status() === status;
  }

  private _card(
    event: IEventSummary,
    now: Date,
    locale: string,
    timezone: string
  ): IEventCard {
    const status = eventStatus(event, now);

    return {
      id: event.id,
      name: event.name,
      logo: eventLogo(event.logo),
      status,
      statusLabel: this.t(EVENT_STATUS_LABEL_KEYS[status]),
      period: this._period(event, locale, timezone),
      location: event.location,
      region: event.region,
      prizePool: event.prizePool,
      // Singular quando é um: "1 equipes" é o tipo de detalhe que denuncia a
      // tela inteira como gerada. A escolha é do `Intl.PluralRules`, e não de
      // um `=== 1` — a regra é do idioma.
      teams: this.t('events.teams', { count: event.teamCount }),
      link: ['event', event.id],
    };
  }

  /**
   * `01 Aug – 25 Aug`, no fuso do relógio único.
   *
   * Torneio sem calendário publicado existe, e `formatDay('')` devolveria `--`:
   * escrever `-- – --` ocuparia a linha inteira para não dizer nada.
   *
   * O teste é `isKnownDate`, e não `=== ''`: data ilegível vinda da origem
   * (`'em breve'`, `'2026-13-45'`) também devolve `--`, e checar só o vazio
   * produzia exatamente o `-- – --` que este método existe para evitar — num
   * card cujo badge, por `eventStatus`, já tinha concluído que não há
   * calendário. Uma pergunta só, nos dois lugares.
   */
  private _period(event: IEventSummary, locale: string, timezone: string): string {
    const start = isKnownDate(event.startDate)
      ? formatDay(event.startDate, locale, timezone)
      : '';
    const end = isKnownDate(event.endDate) ? formatDay(event.endDate, locale, timezone) : '';

    if (start === '' && end === '') return this.t('events.unscheduled');
    if (start === '') return end;
    if (end === '' || end === start) return start;

    return `${ start } – ${ end }`;
  }
}
