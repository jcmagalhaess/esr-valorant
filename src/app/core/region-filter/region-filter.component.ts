import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import {
  REGION_FILTERS,
  REGION_LABEL_KEYS,
  RegionFilter,
} from '../../features/schedule/models/match.model';
import { I18nService } from '../i18n/i18n.service';
import { ShellStateService } from '../state/shell-state.service';

/**
 * Os chips de região, num lugar só.
 *
 * Quatro telas recortam por região — agenda, Live Play, Statistics e Ranking —
 * e a região é **uma** no shell: trocar de aba mantém o recorte, que é o que se
 * espera de um filtro que vive acima do conteúdo. Com a fileira escrita em cada
 * tela, a quinta nasceria com uma região a menos e ninguém notaria até alguém
 * procurar um time de CN e não achar.
 *
 * Lê e escreve pelo `ShellStateService`, que é a emenda com o Host: a lista
 * fechada já é validada lá (`setRegion` ignora o que não está em
 * `REGION_FILTERS`), então este componente não precisa validar de novo.
 */
@Component({
  selector: 'val-region-filter',
  standalone: true,
  imports: [],
  template: `
    <div class="regions" role="group" [attr.aria-label]="t(labelKey())">
      @for (region of regions; track region) {
        <button
          type="button"
          class="regions__chip"
          [class.regions__chip--active]="isActive(region)"
          [attr.aria-pressed]="isActive(region)"
          (click)="select(region)">
          {{ t(regionLabelKeys[region]) }}
        </button>
      }
    </div>
  `,
  styleUrl: './region-filter.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegionFilterComponent {
  private readonly _shell = inject(ShellStateService);

  /**
   * Chave do que o grupo anuncia — `live.regionAria`, `ranking.regionAria`.
   * Quatro telas montam a mesma fileira, e cada uma nomeia a sua.
   */
  public readonly labelKey = input('common.regionsAria');

  protected readonly t = inject(I18nService).t;
  protected readonly regions = REGION_FILTERS;
  protected readonly regionLabelKeys = REGION_LABEL_KEYS;

  protected isActive(region: RegionFilter): boolean {
    return this._shell.region() === region;
  }

  protected select(region: string): void {
    this._shell.setRegion(region);
  }
}
