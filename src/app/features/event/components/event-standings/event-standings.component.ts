import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { I18nService } from '../../../../core/i18n/i18n.service';
import { AvatarComponent } from '../../../../shared/components/avatar/avatar.component';
import { teamLogo } from '../../../../shared/configs/assets.config';
import {
  IPositionMove,
  IStandingRow,
  positionMove,
} from '../../../../shared/models/event.model';
import { formatInteger, formatSigned } from '../../../../shared/utils/format-number';

/** Uma linha já resolvida para o que a tabela desenha. */
interface IStandingView {
  teamId: string;
  name: string;
  logo: string;
  position: number;
  move: IPositionMove;
  /** `▲ +2`, `▼ -1`, `• —`. O símbolo acompanha a cor, e não a substitui. */
  moveLabel: string;
  /** O que o leitor de tela ouve: "subiu 2 posições". */
  moveText: string;
  record: string;
  maps: string;
  /** Com sinal explícito: `+64`, `-19`. */
  diff: string;
  /**
   * O sinal como **booleano**, e não lido de volta da string.
   *
   * O template testava `diff.startsWith('+')`. Com `Intl.NumberFormat` isso
   * deixa de ser confiável: há idioma em que o sinal de menos é `U+2212`, e
   * não o hífen do teclado — a cor da célula sumiria sem erro nenhum.
   */
  diffUp: boolean;
  diffDown: boolean;
  form: readonly { outcome: string; label: string }[];
  qualified: boolean;
}

/**
 * Quadro de posições do torneio.
 *
 * A variação de posição vem de `positionMove`, no modelo: subir é **diminuir**
 * o número da posição, e essa inversão é o erro clássico da coluna — ele passa
 * despercebido porque a seta continua aparecendo, só aponta para o lado
 * errado. Aqui o componente só escolhe o símbolo e a cor.
 */
@Component({
  selector: 'app-event-standings',
  standalone: true,
  imports: [AvatarComponent],
  templateUrl: './event-standings.component.html',
  styleUrl: './event-standings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventStandingsComponent {
  private readonly _i18n = inject(I18nService);

  protected readonly t = this._i18n.t;

  public readonly standings = input.required<readonly IStandingRow[]>();

  /**
   * Com Sem Spoilers ligado a tabela inteira é resultado: posição, vitórias e
   * forma dizem quem ganhou de quem. Quem decide o que fazer com isso é o
   * container; aqui só se recebe a ordem.
   */
  public readonly openTeam = output<string>();

  protected readonly rows = computed<readonly IStandingView[]>(() =>
    this.standings().map((row) => this._view(row))
  );

  protected open(row: IStandingView): void {
    this.openTeam.emit(row.teamId);
  }

  private _view(row: IStandingRow): IStandingView {
    const move = positionMove(row);
    const locale = this._i18n.intlLocale();
    const int = (value: number): string => formatInteger(value, locale);

    return {
      teamId: row.team.id,
      name: row.team.name,
      logo: teamLogo(row.team.logo),
      position: row.position,
      move,
      moveLabel: this._moveLabel(move),
      moveText: this._moveText(move),
      record: `${ int(row.wins) }–${ int(row.losses) }`,
      maps: `${ int(row.mapWins) }–${ int(row.mapLosses) }`,
      // O sinal é a informação no saldo: `+64` e `64` leem diferente numa
      // coluna onde metade dos times é negativa.
      diff: formatSigned(row.roundDiff, locale),
      diffUp: row.roundDiff > 0,
      diffDown: row.roundDiff < 0,
      // `V`/`D` em pt-BR e es, `W`/`L` em en: a inicial é a da palavra, e em
      // inglês "Vitória" não começa com V.
      form: row.form.map((outcome) => ({
        outcome,
        label: this.t(outcome === 'win' ? 'common.result.win' : 'common.result.loss'),
      })),
      qualified: row.qualified,
    };
  }

  private _moveLabel(move: IPositionMove): string {
    if (move.direction === 'up') return `▲ +${ move.amount }`;
    if (move.direction === 'down') return `▼ -${ move.amount }`;

    return '• —';
  }

  /**
   * O texto que o leitor de tela ouve.
   *
   * `▲ +2` não é lido como "subiu duas posições" por leitor nenhum — na melhor
   * das hipóteses vira "triângulo preto apontando para cima, mais dois".
   */
  private _moveText(move: IPositionMove): string {
    if (move.direction === 'up') {
      return this.t('event.standings.move.up', { count: move.amount });
    }

    if (move.direction === 'down') {
      return this.t('event.standings.move.down', { count: move.amount });
    }

    if (move.direction === 'new') return this.t('event.standings.move.new');

    return this.t('event.standings.move.same');
  }
}
