import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { I18nService } from '../../../core/i18n/i18n.service';
import { IStatBar } from '../../models/stats.model';

/**
 * Uma das seis barras da coluna de estatísticas, no formato do HLTV.
 *
 * O componente não calcula nada: recebe `fill` pronto de `toStatBar`, que é
 * onde mora a escala e a inversão do DPR. Dividir assim é o que permite
 * testar a normalização sem montar um `TestBed` — e impede que a regra do
 * "menor é melhor" acabe escrita num template.
 */
@Component({
  selector: 'val-stat-bar',
  standalone: true,
  imports: [],
  template: `
    <span class="stat__label">{{ label() }}</span>

    <span
      class="stat__track"
      role="meter"
      [attr.aria-label]="ariaLabel()"
      [attr.aria-valuenow]="bar().value"
      aria-valuemin="0"
      aria-valuemax="100">
      <span class="stat__fill" [style.width.%]="bar().fill"></span>
    </span>

    <span class="stat__value">{{ bar().value }}</span>
  `,
  styleUrl: './stat-bar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'stat' },
})
export class StatBarComponent {
  public readonly bar = input.required<IStatBar>();

  private readonly _t = inject(I18nService).t;

  public readonly label = computed(() => this._t(this.bar().labelKey));

  /**
   * Diz o que uma barra cheia significa.
   *
   * Sem isso, quem usa leitor de tela ouve "DPR 0.61" e não tem como saber que
   * a barra longa ao lado é elogio — a informação de que menor é melhor está
   * só na largura, que é exatamente o que não chega por áudio.
   */
  public readonly ariaLabel = computed(() => {
    const bar = this.bar();
    const params = { label: this.label(), value: bar.value };

    return this._t(bar.inverted ? 'stats.barAriaInverted' : 'stats.barAria', params);
  });
}
