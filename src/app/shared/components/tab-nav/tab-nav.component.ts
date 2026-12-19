import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export interface ITabItem {
  /** Forma segura (`^[a-z0-9][a-z0-9-]*$`): vira `id` de painel e, um dia, query param. */
  id: string;
  label: string;
}

/**
 * Abas **internas** de uma tela de detalhe.
 *
 * Não são as abas do Host. Pelo contrato, `activeTab` pertence ao Host e o
 * remote só pede a troca por `setActiveTab` — isso vale para a navegação
 * principal do jogo. Já "Visão Geral / Partidas / Carreira" dentro de um
 * perfil é estado de um componente: pôr isso na URL do Host encheria o
 * histórico de navegação com cliques dentro de um modal.
 *
 * Por isso aqui não há rota: o estado é um signal de quem usa o componente.
 *
 * O papel ARIA é `tablist` de verdade, com as setas do teclado funcionando —
 * uma fileira de `<button>` sem isso parece aba para quem vê e não é aba para
 * quem navega por teclado.
 */
@Component({
  selector: 'val-tab-nav',
  standalone: true,
  imports: [],
  template: `
    <div class="tabs__list" role="tablist" [attr.aria-label]="label()">
      @for (tab of tabs(); track tab.id; let index = $index) {
        <button
          type="button"
          role="tab"
          class="tabs__tab"
          [class.tabs__tab--active]="tab.id === active()"
          [id]="'tab-' + tab.id"
          [attr.aria-selected]="tab.id === active()"
          [attr.aria-controls]="'panel-' + tab.id"
          [attr.tabindex]="tab.id === active() ? 0 : -1"
          (click)="select.emit(tab.id)"
          (keydown.arrowright)="move(index, 1)"
          (keydown.arrowleft)="move(index, -1)">
          {{ tab.label }}
        </button>
      }
    </div>
  `,
  styleUrl: './tab-nav.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'tabs' },
})
export class TabNavComponent {
  public readonly tabs = input.required<readonly ITabItem[]>();

  public readonly active = input.required<string>();

  /** O que a `tablist` anuncia — "Abas do perfil", "Abas do torneio". */
  public readonly label = input('Abas');

  public readonly select = output<string>();

  /**
   * Setas circulam entre as abas, como manda o padrão de `tablist`.
   *
   * O módulo com `length` cobre os dois extremos de uma vez e evita o `if`
   * para cada ponta; o `+ length` é o que impede índice negativo em JavaScript,
   * onde `-1 % 3` é `-1`, e não `2`.
   */
  public move(index: number, step: number): void {
    const tabs = this.tabs();

    if (tabs.length === 0) return;

    const next = (index + step + tabs.length) % tabs.length;

    this.select.emit(tabs[next].id);
  }
}
