import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { eventLogo } from '../../configs/assets.config';
import { ITrophy, sortTrophies, TROPHY_LABELS } from '../../models/trophy.model';
import { AvatarComponent } from '../avatar/avatar.component';

/**
 * A prateleira de troféus do topo do perfil, de jogador ou de time.
 *
 * Ícone e não lista: é o currículo visto de relance, e um `<ul>` de texto no
 * topo empurraria as estatísticas para baixo da dobra. O rótulo fica sob o
 * ícone, curto, e o ano ao lado — o resto vai no `title` e no `aria-label`.
 *
 * Sem troféu, o componente não desenha nada: não há "estado vazio" de
 * prateleira, porque um painel escrito "sem títulos" é mais constrangedor que
 * útil e rouba espaço de quem tem pouco a mostrar.
 */
@Component({
  selector: 'val-trophy-shelf',
  standalone: true,
  imports: [AvatarComponent],
  template: `
    @if (sorted().length > 0) {
      <ul class="shelf__list">
        @for (trophy of sorted(); track trophy.id) {
          <li
            class="shelf__item"
            [class.shelf__item--mvp]="trophy.kind === 'mvp'"
            [class.shelf__item--runner-up]="trophy.kind === 'runner-up'"
            [attr.title]="describe(trophy)">
            <val-avatar variant="square" [src]="logo(trophy)" [label]="trophy.event" />

            <span class="shelf__kind">{{ label(trophy) }}</span>
            <span class="shelf__year">{{ trophy.year }}</span>

            <!-- O texto completo só para leitor de tela: na tela ele já está
                 dividido entre o rótulo, o ano e o logo. -->
            <span class="shelf__sr">{{ describe(trophy) }}</span>
          </li>
        }
      </ul>
    }
  `,
  styleUrl: './trophy-shelf.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'shelf' },
})
export class TrophyShelfComponent {
  public readonly trophies = input.required<readonly ITrophy[]>();

  /** Título primeiro, MVP depois — a ordem é do modelo, não do template. */
  public readonly sorted = computed(() => sortTrophies(this.trophies()));

  public logo(trophy: ITrophy): string {
    return eventLogo(trophy.logo);
  }

  public label(trophy: ITrophy): string {
    return TROPHY_LABELS[trophy.kind];
  }

  public describe(trophy: ITrophy): string {
    return `${ TROPHY_LABELS[trophy.kind] } — ${ trophy.event } ${ trophy.year }`;
  }
}
