import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ValorantAssetsService } from '../../../core/data/valorant-assets.service';
import { AvatarComponent } from '../avatar/avatar.component';

/**
 * Retrato de um agente, resolvido em runtime.
 *
 * Recebe o **nome** do agente, e não uma URL: quem conhece o endereço é o
 * `ValorantAssetsService`, que o traz da API oficial com cache. Era este o
 * acoplamento que o pedido veio desfazer — cada tela montava o caminho da
 * imagem por conta própria, e um agente novo exigia editar uma tabela em
 * código.
 *
 * O fallback de iniciais e o `loading="lazy"` vêm do `val-avatar`, que
 * continua sendo quem desenha: este componente só sabe traduzir nome em URL.
 */
@Component({
  selector: 'val-agent-avatar',
  standalone: true,
  imports: [AvatarComponent],
  template: `<val-avatar [src]="src()" [label]="accessibleLabel()" [variant]="variant()" />`,
  styles: ':host { display: contents; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgentAvatarComponent {
  private readonly _assets = inject(ValorantAssetsService);

  /** Nome do agente como o dado o traz: `Jett`, `KAY/O`. */
  public readonly name = input.required<string>();

  /**
   * O que o leitor de tela ouve. Por padrão, o nome do agente — mas numa lista
   * de jogadores o nick identifica melhor a linha do que o agente.
   */
  public readonly label = input<string>('');

  public readonly variant = input<'circle' | 'square'>('circle');

  protected readonly src = computed(() => this._assets.getAgentIcon(this.name()));

  /**
   * Sem rótulo explícito, o nome do agente.
   *
   * Vazio deixaria o `val-avatar` sem nome acessível **e** sem iniciais para
   * desenhar quando a imagem falha — o slot viraria um quadrado mudo.
   */
  protected readonly accessibleLabel = computed(() => this.label() || this.name());
}
