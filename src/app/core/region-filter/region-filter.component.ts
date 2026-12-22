import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import {
  REGION_FILTERS,
  REGION_LABELS,
  RegionFilter,
} from '../../features/schedule/models/match.model';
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
    <div class="regions" role="group" [attr.aria-label]="label()">
      @for (region of regions; track region) {
        <button
          type="button"
          class="regions__chip"
          [class.regions__chip--active]="isActive(region)"
          [attr.aria-pressed]="isActive(region)"
          (click)="select(region)">
          {{ regionLabels[region] }}
        </button>
      }
    </div>
  `,
  styleUrl: './region-filter.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegionFilterComponent {
  private readonly _shell = inject(ShellStateService);

  /** O que o grupo anuncia. "Filtrar por região" na agenda, "Região" na tabela. */
  public readonly label = input('Filtrar por região');

  protected readonly regions = REGION_FILTERS;
  protected readonly regionLabels = REGION_LABELS;

  protected isActive(region: RegionFilter): boolean {
    return this._shell.region() === region;
  }

  protected select(region: string): void {
    this._shell.setRegion(region);
  }
}
