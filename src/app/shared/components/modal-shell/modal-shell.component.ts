import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';

/**
 * A casca dos modais de perfil: backdrop, foco, `Esc`, fechar e voltar.
 *
 * Existe porque Jogador e Time repetiam as mesmas trinta linhas de diálogo, e
 * a terceira cópia chegaria com o Torneio. Concentrar aqui é o que garante que
 * os três tenham o mesmo comportamento de teclado — a parte que mais silencia
 * quando é copiada e esquecida.
 *
 * O conteúdo entra por projeção: esta casca não sabe nada sobre jogador ou
 * time, só sobre ser um diálogo.
 */
@Component({
  selector: 'val-modal-shell',
  standalone: true,
  imports: [],
  templateUrl: './modal-shell.component.html',
  styleUrl: './modal-shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    // `Esc` fecha a camada inteira, e não um passo: quem aperta `Esc` quer
    // sair do modal, não navegar dentro dele. Voltar é o botão de voltar.
    '(document:keydown.escape)': 'close.emit()',
  },
})
export class ModalShellComponent {
  /** Vai para o `aria-label` do diálogo — é o que o leitor de tela anuncia ao entrar. */
  public readonly label = input.required<string>();

  /** O botão de voltar só existe quando há para onde voltar. */
  public readonly canGoBack = input(false);

  public readonly close = output<void>();
  public readonly back = output<void>();

  private readonly _dialog = viewChild.required<ElementRef<HTMLElement>>('dialog');

  /**
   * Quem abriu a camada, para o foco voltar para lá ao fechar.
   *
   * Lido no construtor, que é quando o clique que abriu o modal ainda é o
   * último evento: um quadro depois o `activeElement` já é o diálogo.
   */
  private readonly _opener =
    typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null);

  constructor() {
    // O foco entra no diálogo assim que ele existe. Sem isso o teclado continua
    // na lista atrás da camada, e o `Esc` fecharia algo que nunca foi focado.
    afterNextRender(() => this._dialog().nativeElement.focus());

    inject(DestroyRef).onDestroy(() => {
      // Sem isto, fechar o modal devolve o foco ao `<body>` e quem navega por
      // teclado recomeça do topo da página — depois de ter chegado, com Tab,
      // até o card que abriu a camada.
      //
      // `isConnected` porque o botão que abriu pode ter sumido junto: é o caso
      // de Jogador → Time, em que o alvo do clique estava dentro do modal
      // anterior. Aí o diálogo novo assume o foco um quadro depois.
      if (this._opener?.isConnected) this._opener.focus();
    });
  }
}
