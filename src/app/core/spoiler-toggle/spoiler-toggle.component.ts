import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { I18nService } from '../i18n/i18n.service';
import { ShellStateService } from '../state/shell-state.service';

/**
 * O botão Sem Spoilers, num lugar só.
 *
 * Duas telas mostram placar ao vivo — a agenda e o Live Play — e a preferência
 * é **uma**: ligá-la numa e achá-la desligada na outra seria pior do que não
 * tê-la, porque a pessoa já viu o placar quando descobriu.
 *
 * É preferência de privacidade, e não filtro: por isso ela não entra em
 * `hasActiveFilters` nem é apagada por "Limpar filtros" — ver
 * `ShellStateService.clearFilters`.
 */
@Component({
  selector: 'val-spoiler-toggle',
  standalone: true,
  imports: [],
  template: `
    <button
      type="button"
      class="spoilers"
      [class.spoilers--on]="spoilerFree()"
      [attr.aria-pressed]="spoilerFree()"
      (click)="toggle()">
      <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false">
        <path
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6Z" />
        <circle cx="12" cy="12" r="2.5" fill="none" stroke="currentColor" stroke-width="2" />
      </svg>
      {{ t('spoilers.toggle') }}
    </button>
  `,
  styleUrl: './spoiler-toggle.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SpoilerToggleComponent {
  private readonly _shell = inject(ShellStateService);

  protected readonly t = inject(I18nService).t;

  protected readonly spoilerFree = this._shell.spoilerFree;

  protected toggle(): void {
    this._shell.toggleSpoilerFree();
  }
}
