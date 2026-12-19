import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ClockService } from '../../../../core/state/clock.service';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { agentAvatar, teamLogo } from '../../../../shared/configs/assets.config';
import { AvatarComponent } from '../../../../shared/components/avatar/avatar.component';
import { formatDay } from '../../../../shared/utils/format-date';
import { ITransfer, ITransferTeam, TRANSFER_STATUS_LABELS } from '../../models/transfer.model';

@Component({
  selector: 'app-transfer-card',
  standalone: true,
  imports: [AvatarComponent],
  templateUrl: './transfer-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './transfer-card.component.scss',
})
export class TransferCardComponent {
  private readonly _shell = inject(ShellStateService);
  private readonly _clock = inject(ClockService);

  public readonly transfer = input.required<ITransfer>();

  public readonly statusLabel = computed(() => TRANSFER_STATUS_LABELS[this.transfer().status]);

  public readonly avatar = computed(() => agentAvatar(this.transfer().player.agentAvatar));

  public readonly teamLogo = teamLogo;

  /** Data curta, no fuso do relógio — nunca no do navegador. */
  public readonly date = computed(() =>
    formatDay(this.transfer().date, this._clock.timezone())
  );

  public openPlayer(): void {
    const { player } = this.transfer();

    this._shell.openPlayerProfile({
      id: player.id,
      nickname: player.nickname,
      agent: player.agent,
      agentAvatar: player.agentAvatar,
      team: this.transfer().to?.name ?? this.transfer().from?.name,
      teamLogo: this.transfer().to?.logo ?? this.transfer().from?.logo,
    });
  }

  public openTeam(team: ITransferTeam): void {
    this._shell.openTeamProfile({ id: team.id, name: team.name, logo: team.logo });
  }
}
