import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ClockService } from '../../../../core/state/clock.service';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { AvatarComponent } from '../../../../shared/components/avatar/avatar.component';
import { eventLogo, teamLogo } from '../../../../shared/configs/assets.config';
import { formatDateTime } from '../../../../shared/utils/format-date';
import { MatchRosterComponent } from '../../components/match-roster/match-roster.component';
import { CountdownComponent } from '../../components/countdown/countdown.component';
import { MATCHES } from '../../data/schedule.fixture';
import { IMatch } from '../../models/match.model';

/**
 * Match Center: a partida em tela cheia, com as duas composições.
 *
 * Versão mínima — o que existe hoje é o que o card já conhece. Mapas, rounds e
 * histórico de confrontos entram quando o `backend` trouxer os dados; o botão
 * do accordion precisava de um destino real, não de um link morto.
 */
@Component({
  selector: 'app-match-center',
  standalone: true,
  imports: [RouterLink, AvatarComponent, CountdownComponent, MatchRosterComponent],
  templateUrl: './match-center.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './match-center.component.scss',
})
export class MatchCenterComponent {
  private readonly _route = inject(ActivatedRoute);
  private readonly _shell = inject(ShellStateService);
  private readonly _clock = inject(ClockService);

  private readonly _params = toSignal(this._route.paramMap, {
    initialValue: this._route.snapshot.paramMap,
  });

  /**
   * `null` quando o id não casa com nada — link velho ou URL digitada à mão.
   * A tela mostra "não encontrada" em vez de quebrar, mesma política do
   * `:filter` desconhecido.
   */
  public readonly match = computed<IMatch | null>(() => {
    const id = this._params().get('id');

    return MATCHES.find((item) => item.id === id) ?? null;
  });

  public readonly spoilerFree = this._shell.spoilerFree;

  public readonly showScore = computed(() => {
    const match = this.match();

    return match !== null && match.status !== 'upcoming' && !this.spoilerFree();
  });

  public readonly teamLogo = teamLogo;
  public readonly eventLogo = eventLogo;

  public readonly when = computed(() => {
    const match = this.match();

    if (!match) return '';

    return formatDateTime(match.date, this._clock.timezone());
  });
}
