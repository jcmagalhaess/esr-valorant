import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '../../../../core/i18n/i18n.service';
import { REMOTE_ROOT_ROUTE } from '../../../../core/layout/remote-root-route';
import { ClockService } from '../../../../core/state/clock.service';
import { AvatarComponent } from '../../../../shared/components/avatar/avatar.component';
import { teamLogo } from '../../../../shared/configs/assets.config';
import { formatDay } from '../../../../shared/utils/format-date';
import { IHeadToHead } from '../../models/match-detail.model';

/** Um confronto anterior já formatado para a linha da lista. */
interface IH2HRow {
  matchId: string;
  day: string;
  event: string;
  score1: number;
  score2: number;
  won1: boolean;
  won2: boolean;
}

/**
 * Histórico de confrontos entre os dois times da partida aberta.
 *
 * `showScores` existe porque esta aba é spoiler por tabela inteira: saber que
 * um time lidera 3-1 e ler o placar de cada jogo entrega resultados que a
 * pessoa pediu para não ver. Com o modo ligado, os números **não são
 * renderizados** — a lista continua navegável, só sem o resultado.
 */
@Component({
  selector: 'app-match-h2h',
  standalone: true,
  imports: [RouterLink, AvatarComponent],
  templateUrl: './match-h2h.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './match-h2h.component.scss',
})
export class MatchH2hComponent {
  private readonly _clock = inject(ClockService);
  private readonly _i18n = inject(I18nService);

  public readonly t = this._i18n.t;

  /**
   * Mount point do remote.
   *
   * `['..', matchId]` daqui até funciona — `schedule/match/:id` tem o irmão
   * no mesmo nível —, mas depende de a rota continuar com essa forma exata.
   * Resolver contra a raiz é o mesmo idioma das outras telas e não quebra se
   * alguém aninhar algo sob `match/:id`.
   */
  protected readonly remoteRoot = inject(REMOTE_ROOT_ROUTE);

  public readonly h2h = input.required<IHeadToHead>();

  public readonly showScores = input(true);

  public readonly logo1 = computed(() => teamLogo(this.h2h().team1.logo));
  public readonly logo2 = computed(() => teamLogo(this.h2h().team2.logo));

  public readonly rows = computed<IH2HRow[]>(() => {
    const { team1, team2, matches } = this.h2h();
    const timezone = this._clock.timezone();
    const locale = this._i18n.intlLocale();

    return matches.map((match) => ({
      matchId: match.matchId,
      // Fuso explícito, do relógio único: a data de um confronto antigo não
      // pode cair num dia diferente da que a agenda mostrou para a mesma
      // partida só porque esta tela formatou com o fuso do dispositivo.
      day: formatDay(match.date, locale, timezone),
      event: match.event,
      score1: match.score1,
      score2: match.score2,
      won1: match.winnerId === team1.id,
      won2: match.winnerId === team2.id,
    }));
  });
}
