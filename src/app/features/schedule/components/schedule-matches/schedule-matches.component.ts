import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { I18nService } from '../../../../core/i18n/i18n.service';
import { RegionFilterComponent } from '../../../../core/region-filter/region-filter.component';
import { SpoilerToggleComponent } from '../../../../core/spoiler-toggle/spoiler-toggle.component';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { MENU_SCHEDULE } from '../../../../shared/configs/menu.config';
import { IMenu } from '../../../../shared/interfaces/menu.interface';
import { MATCHES } from '../../data/schedule.fixture';
import { visibleMatches } from '../../models/match.model';

/**
 * Grade de partidas: abas por estado, filtro por região, Sem Spoilers e a
 * lista no outlet.
 *
 * A barra de ferramentas vive aqui, e não em `ViewMatchesComponent`, porque
 * esta fica montada enquanto as abas trocam — o filtro de região não pisca a
 * cada clique.
 */
@Component({
  selector: 'app-schedule-matches',
  standalone: true,
  imports: [
    RouterLink,
    RouterOutlet,
    RouterLinkActive,
    RegionFilterComponent,
    SpoilerToggleComponent,
  ],
  templateUrl: './schedule-matches.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './schedule-matches.component.scss'
})
export class ScheduleMatchesComponent {
  private readonly _shell = inject(ShellStateService);
  private readonly _route = inject(ActivatedRoute);
  private readonly _router = inject(Router);

  /**
   * O contador precisa saber a aba aberta, que é um parâmetro da rota
   * **filha** — e `firstChild` troca de identidade a cada navegação, então não
   * dá para assinar o `paramMap` dele uma vez só. Este signal existe só para
   * marcar "a URL mudou"; quem lê o valor é o `computed` abaixo.
   */
  private readonly _navigated = toSignal(
    this._router.events.pipe(filter((event) => event instanceof NavigationEnd)),
    { initialValue: null }
  );

  public readonly t = inject(I18nService).t;

  public readonly navLinks: IMenu[] = MENU_SCHEDULE;

  /** Lido para o contador; quem desenha e escreve os chips é `val-region-filter`. */
  public readonly region = this._shell.region;

  /**
   * Quantas partidas a aba atual mostra, com os filtros ligados.
   *
   * Mesma função que a grade usa (`visibleMatches`), e não uma contagem
   * paralela: um número no cabeçalho que discorda da lista logo abaixo é pior
   * do que não ter número nenhum.
   */
  public readonly count = computed(() => {
    this._navigated();

    const active = this._route.firstChild?.snapshot.paramMap.get('filter') ?? 'all';

    return visibleMatches(MATCHES, active, this.region(), this._shell.searchQuery()).length;
  });

}
