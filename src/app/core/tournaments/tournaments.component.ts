import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';
import { eventLogo } from '../../shared/configs/assets.config';
import { formatDay } from '../../shared/utils/format-date';
import { CatalogService } from '../data/catalog.service';
import { I18nService } from '../i18n/i18n.service';
import { REMOTE_ROOT_ROUTE } from '../layout/remote-root-route';
import { ClockService } from '../state/clock.service';

/** Um torneio como a sidebar o desenha. */
interface ITournamentLink {
  id: string;
  name: string;
  logo: string;
  /** `Internacional · 31 Jul – 24 Aug`, ou só a região quando não há calendário. */
  meta: string;
  /** `string[]` e não `readonly`: é o que o `routerLink` aceita. */
  link: string[];
}

/**
 * Atalho para as telas de torneio.
 *
 * Existe porque, sem ele, a tela de torneio só era alcançável de dentro de um
 * card de partida expandido — seis abas atrás de dois cliques e de um
 * accordion. Prefixo `val-` pelo mesmo motivo de `val-play-now`: o Host tem
 * componentes homônimos e os dois convivem no mesmo documento.
 */
@Component({
  selector: 'val-tournaments',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, AvatarComponent],
  templateUrl: './tournaments.component.html',
  styleUrl: './tournaments.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TournamentsComponent {
  private readonly _catalog = inject(CatalogService);
  private readonly _clock = inject(ClockService);
  private readonly _i18n = inject(I18nService);

  protected readonly t = this._i18n.t;

  /**
   * Os links saem da **raiz do remote**, via `[relativeTo]`.
   *
   * Absoluto funcionaria rodando sozinho e, dentro do Host, navegaria para
   * fora do Valorant; contar `..` daqui também não fecha, porque a sidebar
   * fica montada enquanto o outlet troca de tela e não há um número fixo de
   * segmentos para subir.
   */
  protected readonly remoteRoot = inject(REMOTE_ROOT_ROUTE);

  protected readonly tournaments = computed<readonly ITournamentLink[]>(() => {
    const timezone = this._clock.timezone();
    const locale = this._i18n.intlLocale();

    return this._catalog.events().map((event) => ({
      id: event.id,
      name: event.name,
      logo: eventLogo(event.logo),
      meta: this._meta(event.region, event.startDate, event.endDate, locale, timezone),
      link: ['event', event.id],
    }));
  });

  /**
   * Região e período na mesma linha, sem buraco quando o calendário falta.
   *
   * Torneio sem data publicada existe no fixture, e `formatDay('')` devolveria
   * `--`: escrever `— · -- – --` ocuparia a linha inteira para não dizer nada.
   */
  private _meta(
    region: string,
    start: string,
    end: string,
    locale: string,
    timezone: string
  ): string {
    const from = start === '' ? '' : formatDay(start, locale, timezone);
    const to = end === '' ? '' : formatDay(end, locale, timezone);
    const period = from === '' ? to : to === '' || to === from ? from : `${ from } – ${ to }`;

    return period === '' ? region : `${ region } · ${ period }`;
  }
}
