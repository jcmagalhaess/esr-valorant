import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

/**
 * Imagem com fallback de iniciais.
 *
 * O fallback não é defensivo: metade dos logos de time não tem arquivo, e os
 * retratos de agente vêm de uma CDN de fora — que a CSP do Host pode recusar,
 * e que pode estar fora do ar. Mesmo com tudo carregando continua valendo: o
 * slot mantém o tamanho, então a lista não salta quando uma falha, e o nome
 * segue legível.
 *
 * O tamanho vem de fora, por `--val-avatar-size`, para o mesmo componente
 * servir ao retrato de 2rem da composição e ao logo de 3rem do card.
 */
@Component({
  selector: 'val-avatar',
  standalone: true,
  imports: [],
  template: `
    @if (!_failed() && src()) {
      <!-- \`lazy\`: os retratos de agente vêm da CDN e pesam ~400KB cada. Sem
           isto, abrir a agenda baixaria os dez de cada partida da lista antes
           de alguém expandir qualquer uma delas. -->
      <img
        [src]="src()"
        [alt]="label()"
        loading="lazy"
        decoding="async"
        (error)="onError()" />
    } @else {
      <span class="avatar__initials" aria-hidden="true">{{ initials() }}</span>
    }
  `,
  styleUrl: './avatar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'avatar',
    '[class.avatar--square]': "variant() === 'square'",
    // Quando cai nas iniciais não há `alt` para o leitor de tela ler; o rótulo
    // no host cobre os dois casos sem duplicar o texto quando a imagem carrega.
    '[attr.role]': '"img"',
    '[attr.aria-label]': 'label()',
  },
})
export class AvatarComponent {
  /** String vazia cai direto no fallback — é o que `assetUrl` devolve ao recusar um nome. */
  public readonly src = input<string>('');

  public readonly label = input.required<string>();

  public readonly variant = input<'circle' | 'square'>('circle');

  protected readonly _failed = signal(false);

  protected readonly initials = computed(() =>
    this.label()
      .replace(/[^\p{L}\p{N} ]/gu, '')
      .trim()
      .slice(0, 2)
      .toUpperCase()
  );

  protected onError(): void {
    this._failed.set(true);
  }
}
