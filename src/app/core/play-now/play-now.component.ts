import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { teamLogo } from '../../shared/configs/assets.config';
import { LIVE_MATCH } from '../data/shell.fixture';
import { ILiveMatch } from '../../shared/models/player.model';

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

  public readonly teamLogo = teamLogo;

  /**
   * O Match Center ainda não existe como tela própria; a aba "Live now" da
   * agenda é o que mais se aproxima e já funciona. Rota **relativa**, porque
   * uma absoluta navegaria para fora do mount point dentro do Host.
   */
  public readonly matchCenterLink = ['schedule', 'live-now'];
}
