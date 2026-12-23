import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { I18nService } from '../i18n/i18n.service';
import { ShellStateService } from '../state/shell-state.service';

/**
 * Barra superior da área principal: busca, badge do jogo e limpar filtros.
 *
 * A busca é **escopada a este remote**. Quando a topbar do Host ganhar o campo
 * global, esta vira o refinamento dentro de Valorant ou cede o lugar — a
 * decisão é do contrato, não daqui. O acoplamento está todo no
 * `ShellStateService`, então a troca não toca este componente.
 */
@Component({
  selector: 'val-filter-bar',
  standalone: true,
  imports: [],
  templateUrl: './filter-bar.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './filter-bar.component.scss',
})
export class FilterBarComponent {
  private readonly _shell = inject(ShellStateService);

  public readonly t = inject(I18nService).t;

  public readonly searchQuery = this._shell.searchQuery;
  public readonly hasActiveFilters = this._shell.hasActiveFilters;

  public onSearch(event: Event): void {
    this._shell.setSearchQuery((event.target as HTMLInputElement).value);
  }

  public clear(): void {
    this._shell.clearFilters();
  }
}
