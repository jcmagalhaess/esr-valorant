import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { REMOTE_ROOT_ROUTE } from '../../../../core/layout/remote-root-route';
import { ClockService } from '../../../../core/state/clock.service';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { AvatarComponent } from '../../../../shared/components/avatar/avatar.component';
import { eventLogo, teamLogo } from '../../../../shared/configs/assets.config';
import { formatDay, formatTime } from '../../../../shared/utils/format-date';
import { IMatch } from '../../models/match.model';
import { CountdownComponent } from '../countdown/countdown.component';
import { MatchRosterComponent } from '../match-roster/match-roster.component';

@Component({
  selector: 'app-match-card',
  standalone: true,
  imports: [RouterLink, AvatarComponent, CountdownComponent, MatchRosterComponent],
  templateUrl: './match-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './match-card.component.scss',
})
export class MatchCardComponent {
  private readonly _shell = inject(ShellStateService);
  private readonly _clock = inject(ClockService);

  public readonly match = input.required<IMatch>();

  public readonly expanded = input(false);

  public readonly toggle = output<void>();

  public readonly spoilerFree = this._shell.spoilerFree;

  public readonly teamLogo = teamLogo;
  public readonly eventLogo = eventLogo;

  public readonly panelId = computed(() => `match-panel-${ this.match().id }`);

  /**
   * Partida que ainda não começou mostra contagem, não placar — e um 0 a 0 de
   * partida futura não é spoiler de nada.
   */
  public readonly isUpcoming = computed(() => this.match().status === 'upcoming');

  /**
   * Quando isto é falso o placar **não é renderizado**, e não apenas escondido
   * por CSS.
   *
   * A diferença é o modo inteiro: um `display: none` deixa o número no DOM, ao
   * alcance de qualquer um que abra o inspetor, copie o texto da página ou use
   * um leitor de tela. O mesmo motivo faz as classes de vencedor/perdedor
   * sumirem junto — a cor do placar entrega o resultado tão bem quanto o
   * número.
   */
  public readonly showScore = computed(() => !this.isUpcoming() && !this.spoilerFree());

  /** Rótulo do estado. "Finished" não é spoiler; o placar é. */
  public readonly statusLabel = computed(
    () => ({ live: 'Live', finished: 'Finished', upcoming: 'Upcoming' })[this.match().status]
  );

  public readonly hour = computed(() =>
    formatTime(this.match().date, this._clock.timezone())
  );

  public readonly day = computed(() =>
    formatDay(this.match().date, this._clock.timezone())
  );

  /**
   * Relativo, com `..` subindo de `schedule/:filter` para `schedule`. Absoluto
   * funcionaria sozinho e navegaria para fora do jogo dentro do Host.
   */
  public readonly matchCenterLink = computed(() => ['..', 'match', this.match().id]);

  /**
   * O torneio não mora sob a agenda, então o caminho sai da **raiz do remote**.
   *
   * Não dá para chegar lá com `..`: a navegação relativa sobe um segmento e
   * para no teto da rota atual, e o segundo `..` viraria literal na URL. Daí o
   * `[relativeTo]` apontando para o token — é o mesmo mount point tanto
   * rodando sozinho quanto federado.
   *
   * O `id` do evento é o nome do arquivo de logo: já tem a forma segura que um
   * segmento de URL exige, e não há um segundo identificador para manter em
   * sincronia com o primeiro.
   */
  public readonly eventLink = computed(() => ['event', this.match().event.logo]);

  protected readonly remoteRoot = inject(REMOTE_ROOT_ROUTE);
}
