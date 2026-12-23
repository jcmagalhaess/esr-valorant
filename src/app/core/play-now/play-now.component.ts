import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LIVE_MATCH } from '../data/shell.fixture';
import { I18nService } from '../i18n/i18n.service';
import { REMOTE_ROOT_ROUTE } from '../layout/remote-root-route';
import { ILiveMatch } from '../../shared/models/player.model';
import { teamShort } from '../../shared/models/team.model';

/**
 * Card de destaque da partida ao vivo.
 *
 * Selector com prefixo `val-`, e não `app-`: o Host tem um `app-play-now` com o
 * mesmo papel, e os dois convivem no mesmo documento quando federado. O prefixo
 * evita que alguém lendo o DOM confunda qual dos dois está na tela.
 */
@Component({
  selector: 'val-play-now',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './play-now.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './play-now.component.scss',
})
export class PlayNowComponent {
  public readonly t = inject(I18nService).t;

  public readonly match: ILiveMatch = LIVE_MATCH;

  /**
   * `LEV vs SEN`.
   *
   * A sigla vem do `id` do time, e não do nome: `teamShort` é a mesma tabela
   * que o ranking e o card de transferência usam, então os três escrevem
   * LEVIATÁN do mesmo jeito.
   */
  public readonly title = computed(() => {
    const home = teamShort({ id: this.match.home.logo, name: this.match.home.name });
    const away = teamShort({ id: this.match.away.logo, name: this.match.away.name });

    return `${ home } vs ${ away }`;
  });

  /**
   * `VCT Americas • Map 2 (Ascent 1–0)`.
   *
   * Liga e nome de mapa vêm do dado (regra 10) — o mapa, inclusive, já chega
   * traduzido da `valorant-api.com` pelo `language=`. O que o dicionário
   * carrega é a moldura: a palavra "Map" e a ordem dos pedaços.
   */
  public readonly meta = computed(() => {
    const { league, mapNumber, map, home, away } = this.match;

    return this.t('sidebar.playNow.meta', {
      league,
      number: mapNumber,
      map,
      score1: home.score,
      score2: away.score,
    });
  });

  /**
   * A aba "Live now" da agenda, resolvida contra a **raiz do remote**.
   *
   * O caminho já era relativo, mas sem `[relativeTo]` ele resolvia contra a
   * `ActivatedRoute` de quem monta o card — e funcionava por acidente: este
   * componente vive no template do `LayoutComponent`, que **é** a raiz do
   * remote. Movê-lo para dentro de qualquer tela quebrava o link sem erro de
   * build e sem erro de runtime, que é a pior forma de quebrar. Era o único
   * link interno do remote sem o token.
   */
  public readonly matchCenterLink = ['schedule', 'live-now'];

  protected readonly remoteRoot = inject(REMOTE_ROOT_ROUTE);
}
