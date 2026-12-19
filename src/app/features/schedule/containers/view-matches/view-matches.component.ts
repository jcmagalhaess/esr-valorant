import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { MATCHES } from '../../data/schedule.fixture';
import { filterByRegion, filterMatches, IMatch, searchMatches } from '../../models/match.model';
import { MatchCardComponent } from '../../components/match-card/match-card.component';

@Component({
  selector: 'app-view-matches',
  standalone: true,
  imports: [MatchCardComponent],
  templateUrl: './view-matches.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './view-matches.component.scss',
})
export class ViewMatchesComponent {
  private readonly _route = inject(ActivatedRoute);
  private readonly _shell = inject(ShellStateService);

  private readonly _filter = toSignal(this._route.paramMap, {
    initialValue: this._route.snapshot.paramMap,
  });

  /**
   * Um accordion aberto por vez.
   *
   * Vários abertos empurrariam a lista para baixo até ela deixar de ser uma
   * grade. O estado é local: trocar de aba fecha o painel, que é o que se
   * espera ao mudar de contexto.
   */
  public readonly expandedId = signal<string | null>(null);

  /**
   * Três filtros compostos, cada um uma função pura testável à parte: estado
   * pela rota, região e busca pelo shell.
   */
  public readonly matches = computed<IMatch[]>(() => {
    const byStatus = filterMatches(MATCHES, this._filter().get('filter') ?? 'all');
    const byRegion = filterByRegion(byStatus, this._shell.region());

    return searchMatches(byRegion, this._shell.searchQuery());
  });

  /** Separa "esta aba está vazia" de "os filtros zeraram a lista". */
  public readonly filteredOut = computed(
    () => this.matches().length === 0 && this._shell.hasActiveFilters()
  );

  public toggle(id: string): void {
    this.expandedId.update((current) => (current === id ? null : id));
  }
}
