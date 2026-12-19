import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IMapResult } from '../../models/match-detail.model';

/**
 * Placar por mapa da série.
 *
 * **Isto é spoiler.** Quem monta a tela só deve instanciar este componente
 * quando o resultado pode aparecer — ele não conhece o modo Sem Spoilers de
 * propósito, para que a decisão de renderizar (e não de esconder com CSS) fique
 * num lugar só, junto com a do placar da série.
 */
@Component({
  selector: 'app-match-maps',
  standalone: true,
  imports: [],
  templateUrl: './match-maps.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './match-maps.component.scss',
})
export class MatchMapsComponent {
  public readonly maps = input.required<readonly IMapResult[]>();

  public readonly team1Name = input.required<string>();
  public readonly team2Name = input.required<string>();

  /** Rounds de um mapa não empatam no formato competitivo; `>` basta. */
  public won1(result: IMapResult): boolean {
    return result.score1 > result.score2;
  }
}
