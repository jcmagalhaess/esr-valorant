import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ClockService } from '../../../../core/state/clock.service';

const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

const pad = (value: number): string => `${ value }`.padStart(2, '0');

@Component({
  selector: 'app-countdown',
  standalone: true,
  imports: [],
  templateUrl: './countdown.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './countdown.component.scss'
})
export class CountdownComponent {
  private readonly _clock = inject(ClockService);

  public readonly targetDate = input.required<string>();

  /**
   * Milissegundos restantes, ou `null` para data inválida.
   *
   * `null` em vez de deixar o `NaN` correr: `new Date('qualquer coisa')` dá
   * `NaN`, `Math.max(NaN, 0)` também, nenhuma comparação de faixa pega e a
   * tela renderizava `NaN:NaN:NaN`. Com data vinda de API, isso deixa de ser
   * hipótese.
   */
  private readonly _remaining = computed<number | null>(() => {
    const target = new Date(this.targetDate()).getTime();

    if (Number.isNaN(target)) return null;

    // O relógio é lido daqui, e não de `Date.now()`: é o que faz todos os
    // contadores da tela virarem no mesmo segundo.
    return Math.max(target - this._clock.now().getTime(), 0);
  });

  public readonly invalid = computed(() => this._remaining() === null);

  public readonly done = computed(() => this._remaining() === 0);

  /**
   * `HH:MM:SS`, com as horas acumulando em vez de virar dias.
   *
   * Uma partida daqui a dois dias lê `50:14:09`. Preferido a `2d 02:14:09`
   * porque é um formato só: a largura da coluna não muda conforme a partida
   * se aproxima, e com `tabular-nums` os cards ficam alinhados.
   */
  public readonly label = computed(() => {
    const remaining = this._remaining();

    if (remaining === null) return '--:--:--';

    const hours = Math.floor(remaining / HOUR);
    const minutes = Math.floor((remaining % HOUR) / MINUTE);
    const seconds = Math.floor((remaining % MINUTE) / SECOND);

    return `${ pad(hours) }:${ pad(minutes) }:${ pad(seconds) }`;
  });
}
