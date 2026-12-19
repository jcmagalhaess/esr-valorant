import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';
import { agentAvatar, teamLogo } from '../../shared/configs/assets.config';
import { IPlayerProfile } from '../../shared/models/player.model';

interface IStat {
  label: string;
  value: string;
}

/**
 * Perfil do jogador em camada sobre a tela.
 *
 * Modal, e não rota: abrir um perfil não deve mexer na URL do Host. Quando ele
 * virar deep link, o caminho é `actions.navigate()` do contrato, com segmentos
 * seguros — nunca um `navigateByUrl` absoluto, que escaparia do mount point.
 *
 * Esta é a versão mínima. A prateleira de troféus, as 6 barras de stats e o
 * roster strip são o próximo incremento, com os dados que o `backend` ainda
 * vai trazer.
 */
@Component({
  selector: 'val-player-profile',
  standalone: true,
  imports: [AvatarComponent],
  templateUrl: './player-profile.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './player-profile.component.scss',
  host: {
    '(document:keydown.escape)': 'close.emit()',
  },
})
export class PlayerProfileComponent {
  public readonly player = input.required<IPlayerProfile>();

  public readonly close = output<void>();

  private readonly _dialog = viewChild.required<ElementRef<HTMLElement>>('dialog');

  public readonly avatar = computed(() => agentAvatar(this.player().agentAvatar));

  public readonly teamLogo = computed(() => {
    const logo = this.player().teamLogo;

    return logo ? teamLogo(logo) : '';
  });

  /**
   * Só os números que existem.
   *
   * Um card de transferência conhece jogador e agente, mas não rating nem
   * ACS; preencher com zero mostraria um perfil que mente. Ausente é ausente.
   */
  public readonly stats = computed<IStat[]>(() => {
    const { rating, acs, kd, hs } = this.player();
    const stats: IStat[] = [];

    if (rating !== undefined) stats.push({ label: 'Rating', value: rating.toFixed(2) });
    if (acs !== undefined) stats.push({ label: 'ACS', value: `${ acs }` });
    if (kd !== undefined) stats.push({ label: 'K/D', value: kd.toFixed(2) });
    if (hs !== undefined) stats.push({ label: 'HS%', value: `${ hs }%` });

    return stats;
  });

  constructor() {
    // O foco entra no diálogo assim que ele existe. Sem isso o teclado continua
    // na lista atrás da camada, e o `Esc` fecharia algo que nunca foi focado.
    afterNextRender(() => this._dialog().nativeElement.focus());
  }
}
