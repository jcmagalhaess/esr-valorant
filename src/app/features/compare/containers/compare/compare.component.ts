import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { CatalogService } from '../../../../core/data/catalog.service';
import { ALL_TEAM_DETAILS } from '../../../../core/data/teams.fixture';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { AvatarComponent } from '../../../../shared/components/avatar/avatar.component';
import { teamLogo } from '../../../../shared/configs/assets.config';
import { ITeamDetail, ITeamSplit, resolveSplit } from '../../../../shared/models/team.model';

/** Uma coluna da comparação: o time e o recorte escolhido dele. */
interface ILine {
  team: ITeamDetail;
  split: ITeamSplit;
}

/**
 * Comparação de lines, o destino do botão "Comparar lines" do perfil de time.
 *
 * Duas colunas no máximo. Comparar três elencos lado a lado não cabe na
 * largura útil sem virar rolagem horizontal, e a pergunta que a tela responde
 * — "o que mudou entre estas duas lines" — é binária por natureza.
 *
 * O estado mora na **URL**, e não num serviço: comparação é o tipo de tela que
 * se manda por link. Isso também significa que os parâmetros são entrada não
 * confiável, e por isso todo id passa pelo catálogo antes de virar coluna.
 */
@Component({
  selector: 'app-compare',
  standalone: true,
  imports: [AvatarComponent],
  templateUrl: './compare.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './compare.component.scss',
})
export class CompareComponent {
  private readonly _route = inject(ActivatedRoute);
  private readonly _router = inject(Router);
  private readonly _catalog = inject(CatalogService);
  private readonly _shell = inject(ShellStateService);

  private readonly _params = toSignal(this._route.queryParamMap, {
    initialValue: this._route.snapshot.queryParamMap,
  });

  /** Segunda coluna escolhida na tela. A primeira vem sempre da URL. */
  private readonly _second = signal<string | null>(null);

  public readonly teamLogo = teamLogo;

  /** Todo time conhecido, para o seletor da segunda coluna. */
  public readonly options = ALL_TEAM_DETAILS;

  public readonly lines = computed<ILine[]>(() => {
    const params = this._params();
    const asked = (params.get('teams') ?? '')
      .split(',')
      // Teto antes de qualquer trabalho: `?teams=` com mil ids faria mil
      // buscas no catálogo antes de o `slice` adiantar alguma coisa.
      .slice(0, 2)
      .map((id) => id.trim())
      .filter((id) => id.length > 0);

    const ids = [...new Set([...asked, this._second()].filter((id): id is string => id !== null))]
      .slice(0, 2);

    const splitId = params.get('split');

    return ids.flatMap((id, index) => {
      // O catálogo só resolve id conhecido, então um `?teams=../../etc` não
      // vira coluna — some, e a tela mostra o estado vazio.
      const team = this._catalog.team(id);

      if (team === null) return [];

      // O `split` da URL vale para a coluna que veio com ele; a segunda abre
      // no recorte mais recente, que é o que se quer comparar contra.
      const split = resolveSplit(team, index === 0 ? splitId : null);

      return split === null ? [] : [{ team, split }];
    });
  });

  public readonly empty = computed(() => this.lines().length === 0);

  /** Com uma coluna só, a tela ainda convida a escolher a segunda. */
  public readonly needsSecond = computed(() => this.lines().length === 1);

  public addSecond(id: string): void {
    this._second.set(id === '' ? null : id);
  }

  public openTeam(id: string): void {
    this._shell.openTeamProfile(id);
  }

  /** Relativo: `..` sobe de `compare` para a raiz do remote, e de lá para a agenda. */
  public backToSchedule(): void {
    void this._router.navigate(['..', 'schedule'], { relativeTo: this._route });
  }
}
