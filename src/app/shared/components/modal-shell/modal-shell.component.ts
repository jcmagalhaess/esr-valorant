import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { I18nService } from '../../../core/i18n/i18n.service';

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
  protected readonly t = inject(I18nService).t;

  /** Vai para o `aria-label` do diálogo — é o que o leitor de tela anuncia ao entrar. */
  public readonly label = input.required<string>();

  /** O botão de voltar só existe quando há para onde voltar. */
  public readonly canGoBack = input(false);

  public readonly close = output<void>();
  public readonly back = output<void>();

  private readonly _dialog = viewChild.required<ElementRef<HTMLElement>>('dialog');

  constructor() {
    // O foco entra no diálogo assim que ele existe. Sem isso o teclado continua
    // na lista atrás da camada, e o `Esc` fecharia algo que nunca foi focado.
    //
    // Devolver o foco ao fechar **não** é daqui: quem guarda o gatilho é o
    // `LayoutComponent`, e ele guarda o **primeiro** da sequência. Jogador →
    // Time → Jogador troca o conteúdo da camada sem fechá-la, e um restore por
    // casca devolveria o foco a um botão que já saiu do DOM.
    afterNextRender(() => this._dialog().nativeElement.focus());
  }
}
