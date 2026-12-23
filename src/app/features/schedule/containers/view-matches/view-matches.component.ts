import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { I18nService } from '../../../../core/i18n/i18n.service';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { MATCHES } from '../../data/schedule.fixture';
import { IMatch, visibleMatches } from '../../models/match.model';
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

  public readonly t = inject(I18nService).t;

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
   * pela rota, região e busca pelo shell. A composição mora no modelo porque o
   * cabeçalho da grade conta a mesma lista.
   */
  public readonly matches = computed<IMatch[]>(() =>
    visibleMatches(
      MATCHES,
      this._filter().get('filter') ?? 'all',
      this._shell.region(),
      this._shell.searchQuery()
    )
  );

  /** Separa "esta aba está vazia" de "os filtros zeraram a lista". */
  public readonly filteredOut = computed(
    () => this.matches().length === 0 && this._shell.hasActiveFilters()
  );

  public toggle(id: string): void {
    this.expandedId.update((current) => (current === id ? null : id));
  }
}
