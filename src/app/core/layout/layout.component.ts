import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ValorantAssetsService } from '../data/valorant-assets.service';
import { FilterBarComponent } from '../filter-bar/filter-bar.component';
import { LeaguesComponent } from '../leagues/leagues.component';
import { PlayNowComponent } from '../play-now/play-now.component';
import { PlayerProfileComponent } from '../player-profile/player-profile.component';
import { PrimaryNavComponent } from '../primary-nav/primary-nav.component';
import { provideRemoteRootRoute } from './remote-root-route';
import { ShellStateService } from '../state/shell-state.service';
import { TeamProfileComponent } from '../team-profile/team-profile.component';
import { TournamentsComponent } from '../tournaments/tournaments.component';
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
    PrimaryNavComponent,
    PlayNowComponent,
    WeeklyRankingComponent,
    TournamentsComponent,
    LeaguesComponent,
    FilterBarComponent,
    PlayerProfileComponent,
    TeamProfileComponent,
  ],
  templateUrl: './layout.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './layout.component.scss',
  // Publica a própria rota como a raiz do remote. Tudo que o outlet monta
  // descende deste injetor, então qualquer tela alcança o token e navega
  // relativo ao mount point em vez de contar `..`.
  providers: [provideRemoteRootRoute()],
})
export class LayoutComponent {
  private readonly _shell = inject(ShellStateService);

  /**
   * Os assets oficiais começam a carregar aqui, na raiz do remote.
   *
   * Não num `APP_INITIALIZER`: federado ele não existe — o Host importa
   * `app.routes.ts`, e `app.config.ts` nunca roda. Este componente é a rota
   * `''` do remote nos dois modos, então é o primeiro ponto que existe sempre.
   */
  private readonly _assets = inject(ValorantAssetsService);

  /** O topo da pilha — só ele é renderizado. */
  public readonly openProfile = this._shell.openProfile;
  public readonly canGoBack = this._shell.canGoBack;

  private readonly _anyOpen = computed(() => this.openProfile() !== null);

  /** Quem abriu o modal, para devolver o foco quando ele fechar. */
  private _trigger: HTMLElement | null = null;

  constructor() {
    void this._assets.ensureLoaded();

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

  public closeProfiles(): void {
    this._shell.closeProfiles();
  }

  public back(): void {
    this._shell.backProfile();
  }
}
