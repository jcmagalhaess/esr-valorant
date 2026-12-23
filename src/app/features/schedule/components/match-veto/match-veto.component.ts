import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ValorantAssetsService } from '../../../../core/data/valorant-assets.service';
import { I18nService } from '../../../../core/i18n/i18n.service';
import { IVetoStep } from '../../models/match-detail.model';

/** `BAN` / `PICK` / `DECIDER` são glossário: mesmo texto nos três idiomas. */
const ACTION_KEYS: Record<IVetoStep['action'], string> = {
  ban: 'glossary.ban',
  pick: 'glossary.pick',
  decider: 'glossary.decider',
};

/** O passo do veto já traduzido para o que a linha mostra. */
interface IVetoEntry {
  order: number;
  /** Quem agiu: o nome do time, ou "Sobrou" quando não foi ninguém. */
  actor: string;
  action: string;
  map: string;
  /** Arte oficial do mapa, vazia enquanto a API não respondeu. */
  image: string;
  /** Separado de `action` para o template não comparar string de rótulo. */
  isBan: boolean;
}

/**
 * Log numerado do veto de mapas.
 *
 * Lista **ordenada** de verdade (`<ol>`), e não `<div>`s com um número
 * escrito ao lado: a ordem é o conteúdo aqui — o terceiro passo só faz
 * sentido depois dos dois bans que o precedem — e é ela que o leitor de tela
 * anuncia sem precisar ler "1.", "2." em voz alta.
 *
 * Ban sai em tom apagado e pick em destaque porque a leitura rápida que a
 * pessoa faz é "quais mapas sobraram", não "o que foi banido": o contraste faz
 * os mapas jogados saltarem de uma lista de sete.
 */
@Component({
  selector: 'app-match-veto',
  standalone: true,
  imports: [],
  templateUrl: './match-veto.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './match-veto.component.scss',
})
export class MatchVetoComponent {
  private readonly _assets = inject(ValorantAssetsService);

  public readonly t = inject(I18nService).t;

  public readonly steps = input.required<readonly IVetoStep[]>();

  /**
   * Os nomes chegam por input em vez de o componente buscar os times.
   *
   * `IVetoStep.side` é `'team1' | 'team2'` — um índice, não um nome. Resolver
   * isso aqui dentro exigiria o `IMatchDetail` inteiro só para ler dois campos.
   */
  public readonly team1Name = input.required<string>();
  public readonly team2Name = input.required<string>();

  public readonly entries = computed<IVetoEntry[]>(() =>
    this.steps().map((step) => ({
      order: step.order,
      actor: this._actor(step),
      action: this.t(ACTION_KEYS[step.action]),
      map: step.map,
      // Arte oficial, pelo nome do mapa. Vazia enquanto a API não respondeu —
      // e aí a linha fica só com o nome, que já era o que havia antes.
      image: this._assets.getMapIcon(step.map),
      isBan: step.action === 'ban',
    }))
  );

  private _actor(step: IVetoStep): string {
    if (step.side === 'team1') return this.team1Name();
    if (step.side === 'team2') return this.team2Name();

    // O último mapa não foi escolhido por ninguém: é o que restou do veto.
    // Escrever o nome de um time aqui seria afirmar uma decisão que não houve.
    return this.t('match.veto.leftover');
  }
}
