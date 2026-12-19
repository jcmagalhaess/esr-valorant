import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { FilterBarComponent } from '../filter-bar/filter-bar.component';
import { LeaguesComponent } from '../leagues/leagues.component';
import { PlayNowComponent } from '../play-now/play-now.component';
import { PlayerProfileComponent } from '../player-profile/player-profile.component';
import { ShellStateService } from '../state/shell-state.service';
import { TeamProfileComponent } from '../team-profile/team-profile.component';
import { WeeklyRankingComponent } from '../weekly-ranking/weekly-ranking.component';

/**
 * Casca deste remote: sidebar à esquerda e área principal à direita.
 *
 * Duas colunas e nenhuma intermediária — a agenda tinha um menu lateral
 * próprio, que virava uma terceira coluna assim que esta sidebar existisse.
 * Esse menu saiu de `ScheduleComponent`; o card de partida ao vivo foi
 * absorvido pelo Play Now e os filtros de região, pelos chips da grade.
 */
@Component({
  selector: 'val-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    PlayNowComponent,
    WeeklyRankingComponent,
    LeaguesComponent,
    FilterBarComponent,
    PlayerProfileComponent,
    TeamProfileComponent,
  ],
  templateUrl: './layout.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './layout.component.scss',
})
export class LayoutComponent {
  private readonly _shell = inject(ShellStateService);

  public readonly openPlayer = this._shell.openPlayer;
  public readonly openTeam = this._shell.openTeam;

  /** Qualquer um dos dois perfis conta como "há um modal aberto". */
  private readonly _anyOpen = computed(
    () => this.openPlayer() !== null || this.openTeam() !== null
  );

  /** Quem abriu o modal, para devolver o foco quando ele fechar. */
  private _trigger: HTMLElement | null = null;

  constructor() {
    effect(() => {
      if (this._anyOpen()) {
        // Só guarda o primeiro: Jogador → Time → Jogador troca o conteúdo da
        // camada sem fechá-la, e o foco tem que voltar para quem abriu a
        // sequência, não para um botão que já saiu do DOM.
        this._trigger ??= document.activeElement as HTMLElement | null;
        return;
      }

      // Foco de volta no gatilho. Sem isso o teclado volta para o início do
      // documento — que, federado, é o topo do Host, e não esta lista.
      this._trigger?.focus();
      this._trigger = null;
    });
  }

  public closeProfile(): void {
    this._shell.closePlayerProfile();
  }

  public closeTeam(): void {
    this._shell.closeTeamProfile();
  }
}
