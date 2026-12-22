import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LIVE_MATCH } from '../data/shell.fixture';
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

  /** `VCT Americas • Map 2 (Ascent 1–0)`. */
  public readonly meta = computed(() => {
    const { league, mapNumber, map, home, away } = this.match;

    return `${ league } • Map ${ mapNumber } (${ map } ${ home.score }–${ away.score })`;
  });

  /**
   * O Match Center ainda não existe como tela própria; a aba "Live now" da
   * agenda é o que mais se aproxima e já funciona. Rota **relativa**, porque
   * uma absoluta navegaria para fora do mount point dentro do Host.
   */
  public readonly matchCenterLink = ['schedule', 'live-now'];
}
