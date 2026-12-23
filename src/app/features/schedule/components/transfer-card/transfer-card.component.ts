import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { I18nService } from '../../../../core/i18n/i18n.service';
import { ClockService } from '../../../../core/state/clock.service';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { AgentAvatarComponent } from '../../../../shared/components/agent-avatar/agent-avatar.component';
import { roleForAgent } from '../../../../shared/models/player.model';
import { teamShort } from '../../../../shared/models/team.model';
import { formatDay } from '../../../../shared/utils/format-date';
import { ITransfer, ITransferTeam, TRANSFER_STATUS_LABEL_KEYS } from '../../models/transfer.model';

/**
 * Card de uma movimentação de mercado.
 *
 * Três faixas: estado e data, jogador, e o movimento `LEV → MIBR` no rodapé.
 *
 * Os times aparecem pela **sigla**, e não pelo nome inteiro com logo: três
 * cards por página não dão largura para "Team Liquid Brazil" em duas colunas,
 * e era daí que vinha o `LE… → MI…` — a versão anterior cortava o nome
 * justamente no que identificava o time. A sigla cabe sempre, e o nome
 * completo continua no `title` e no `aria-label` do botão.
 */
@Component({
  selector: 'app-transfer-card',
  standalone: true,
  imports: [AgentAvatarComponent],
  templateUrl: './transfer-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './transfer-card.component.scss',
})
export class TransferCardComponent {
  private readonly _shell = inject(ShellStateService);
  private readonly _clock = inject(ClockService);
  private readonly _i18n = inject(I18nService);

  public readonly t = this._i18n.t;

  public readonly transfer = input.required<ITransfer>();

  public readonly statusLabel = computed(() =>
    this.t(TRANSFER_STATUS_LABEL_KEYS[this.transfer().status])
  );

  /** Função deduzida do agente, como no resto do remote. */
  public readonly role = computed(() => roleForAgent(this.transfer().player.agent));

  public readonly short = teamShort;

  /** Data curta, no fuso do relógio — nunca no do navegador. */
  public readonly date = computed(() =>
    formatDay(this.transfer().date, this._i18n.intlLocale(), this._clock.timezone())
  );

  public openPlayer(): void {
    this._shell.openPlayerProfile(this.transfer().player.id);
  }

  public openTeam(team: ITransferTeam): void {
    this._shell.openTeamProfile(team.id);
  }
}
