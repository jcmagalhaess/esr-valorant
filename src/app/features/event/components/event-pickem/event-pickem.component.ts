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
  IBracketMatch,
  IBracketRound,
  isPickable,
  PickemPicks,
} from '../../../../shared/models/event.model';
import { ITeamRef } from '../../../../shared/models/team.model';

/** O que o container recebe: confronto + time escolhido. Ele decide se vira palpite ou desfaz. */
export interface IPickemChoice {
  matchId: string;
  teamId: string;
}

interface IPickemOption {
  teamId: string;
  name: string;
  logo: string;
  known: boolean;
  picked: boolean;
  disabled: boolean;
  /** `correct`/`wrong` só existem depois do resultado — antes disso, palpite é pendência. */
  state: 'none' | 'picked' | 'correct' | 'wrong';
}

interface IPickemRow {
  id: string;
  note: string;
  /** Vazio enquanto não começou, para não anunciar `0 – 0` como placar. */
  score: string;
  label: string;
  options: readonly IPickemOption[];
}

interface IPickemSection {
  id: string;
  label: string;
  rows: readonly IPickemRow[];
}

/**
 * Lista de palpites do Pick'em, uma linha por confronto do chaveamento.
 *
 * Componente de apresentação: ele não escreve palpite nenhum. O clique sobe
 * como intenção e quem decide — inclusive revalidando o prazo — é o container.
 * O `disabled` daqui é conforto de UI; o estado real está do outro lado.
 */
@Component({
  selector: 'app-event-pickem',
  standalone: true,
  imports: [AvatarComponent],
  templateUrl: './event-pickem.component.html',
  styleUrl: './event-pickem.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventPickemComponent {
  protected readonly t = inject(I18nService).t;

  public readonly rounds = input.required<readonly IBracketRound[]>();

  public readonly picks = input.required<PickemPicks>();

  /**
   * Com Sem Spoilers ligado, "Acertou"/"Errou" entrega o resultado da partida
   * tão bem quanto o placar: basta ver em quem a pessoa palpitou.
   *
   * O palpite continua visível e o confronto continua palpitável — o que some
   * é só o veredito. Esconder o palpite junto seria esconder o que a própria
   * pessoa escreveu.
   */
  public readonly showResults = input(true);

  public readonly choose = output<IPickemChoice>();

  protected readonly sections = computed<readonly IPickemSection[]>(() => {
    const picks = this.picks();

    return this.rounds().map((round) => ({
      id: round.id,
      label: round.label,
      rows: round.matches.map((match) => this._row(round.label, match, picks)),
    }));
  });

  private _row(round: string, match: IBracketMatch, picks: PickemPicks): IPickemRow {
    const pick = picks[match.id] ?? null;
    const open = isPickable(match);
    const options = [match.teamA, match.teamB].map((team) =>
      this._option(match, team, pick, open)
    );
    const note = this._note(match, open);

    return {
      id: match.id,
      note,
      score: match.status === 'scheduled' ? '' : `${ match.scoreA } – ${ match.scoreB }`,
      // O grupo precisa de nome próprio: sem ele, o leitor de tela anuncia dois
      // botões soltos e a pessoa não sabe de qual confronto são.
      label: this.t('event.pickem.rowAria', {
        round,
        teams: options.map((option) => option.name).join(' x '),
        note,
      }),
      options,
    };
  }

  private _option(
    match: IBracketMatch,
    team: ITeamRef | null,
    pick: string | null,
    open: boolean
  ): IPickemOption {
    if (team === null) {
      return {
        teamId: '',
        name: this.t('common.tbd'),
        logo: '',
        known: false,
        picked: false,
        disabled: true,
        state: 'none',
      };
    }

    const picked = pick === team.id;

    return {
      teamId: team.id,
      name: team.name,
      logo: teamLogo(team.logo),
      known: true,
      picked,
      disabled: !open,
      state: this._state(match, team.id, picked),
    };
  }

  private _state(match: IBracketMatch, teamId: string, picked: boolean): IPickemOption['state'] {
    if (!picked) return 'none';

    // Sem vencedor o palpite não é nem acerto nem erro — pintá-lo de vermelho
    // antes da partida puniria quem palpita cedo, que é o ponto do Pick'em.
    // Com Sem Spoilers, todo palpite fica neste mesmo estado: o veredito não
    // é calculado, então nem a classe de cor chega ao DOM para ser lida no
    // inspetor.
    if (match.winnerId === null || !this.showResults()) return 'picked';

    return match.winnerId === teamId ? 'correct' : 'wrong';
  }

  private _note(match: IBracketMatch, open: boolean): string {
    if (match.winnerId !== null || match.status === 'done') {
      return this.t('event.pickem.note.closed');
    }

    if (match.status === 'live') return this.t('event.pickem.note.live');
    if (!open) return this.t('event.pickem.note.waiting');

    return this.t('event.pickem.note.open');
  }

  protected pick(row: IPickemRow, option: IPickemOption): void {
    if (option.disabled || !option.known) return;

    this.choose.emit({ matchId: row.id, teamId: option.teamId });
  }
}
