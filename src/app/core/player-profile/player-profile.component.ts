import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
  afterNextRender,
} from '@angular/core';
import { agentAvatar, teamLogo } from '../../shared/configs/assets.config';
import { IRankedPlayer } from '../../shared/models/player.model';

/**
 * Perfil do jogador em camada sobre a tela.
 *
 * Modal, e não rota: abrir um perfil não deve mexer na URL do Host. Quando ele
 * virar deep link, o caminho é `actions.navigate()` do contrato, com segmentos
 * seguros — nunca um `navigateByUrl` absoluto, que escaparia do mount point.
 *
 * Esta é a versão mínima: avatar, time e os quatro números que o ranking já
 * tem. A prateleira de troféus, as 6 barras de stats e o roster strip são o
 * próximo incremento, com os dados que o `backend` ainda vai trazer.
 */
@Component({
  selector: 'val-player-profile',
  standalone: true,
  imports: [],
  templateUrl: './player-profile.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './player-profile.component.scss',
  host: {
    '(document:keydown.escape)': 'close.emit()',
  },
})
export class PlayerProfileComponent {
  public readonly player = input.required<IRankedPlayer>();

  public readonly close = output<void>();

  private readonly _dialog = viewChild.required<ElementRef<HTMLElement>>('dialog');

  public readonly teamLogo = teamLogo;

  constructor() {
    // O foco entra no diálogo assim que ele existe. Sem isso o teclado continua
    // na lista atrás da camada, e o `Esc` fecharia algo que nunca foi focado.
    afterNextRender(() => this._dialog().nativeElement.focus());
  }

  public avatar(): string {
    return agentAvatar(this.player().agentAvatar);
  }

  public initials(): string {
    return this.player().nickname.slice(0, 2).toUpperCase();
  }

  public onAvatarError(event: Event): void {
    (event.target as HTMLImageElement).hidden = true;
  }
}
