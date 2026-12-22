import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogService } from '../../../../core/data/catalog.service';
import { REMOTE_ROOT_ROUTE } from '../../../../core/layout/remote-root-route';
import { ClockService } from '../../../../core/state/clock.service';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { AvatarComponent } from '../../../../shared/components/avatar/avatar.component';
import { AgentAvatarComponent } from '../../../../shared/components/agent-avatar/agent-avatar.component';
import { teamLogo } from '../../../../shared/configs/assets.config';
import { teamShort } from '../../../../shared/models/team.model';
import { formatDay, formatTime } from '../../../../shared/utils/format-date';
import { IMapPlayer, IMapResult, mapHighlights } from '../../models/match-detail.model';
import { IMatch } from '../../models/match.model';
import { CountdownComponent } from '../countdown/countdown.component';
import { MatchRosterComponent } from '../match-roster/match-roster.component';

/** Um nome em destaque no mapa aberto. */
export interface IHighlight {
  player: IMapPlayer;
  teamShort: string;
}

@Component({
  selector: 'app-match-card',
  standalone: true,
  imports: [RouterLink, AvatarComponent, AgentAvatarComponent, CountdownComponent, MatchRosterComponent],
  templateUrl: './match-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './match-card.component.scss',
})
export class MatchCardComponent {
  private readonly _shell = inject(ShellStateService);
  private readonly _clock = inject(ClockService);
  private readonly _catalog = inject(CatalogService);

  public readonly match = input.required<IMatch>();

  public readonly expanded = input(false);

  public readonly toggle = output<void>();

  public readonly spoilerFree = this._shell.spoilerFree;

  public readonly teamLogo = teamLogo;

  public readonly panelId = computed(() => `match-panel-${ this.match().id }`);

  /**
   * Partida que ainda não começou mostra contagem, não placar — e um 0 a 0 de
   * partida futura não é spoiler de nada.
   */
  public readonly isUpcoming = computed(() => this.match().status === 'upcoming');

  /**
   * Quando isto é falso o placar **não é renderizado**, e não apenas escondido
   * por CSS.
   *
   * A diferença é o modo inteiro: um `display: none` deixa o número no DOM, ao
   * alcance de qualquer um que abra o inspetor, copie o texto da página ou use
   * um leitor de tela. O mesmo motivo faz as classes de vencedor/perdedor
   * sumirem junto — a cor do placar entrega o resultado tão bem quanto o
   * número.
   */
  public readonly showScore = computed(() => !this.isUpcoming() && !this.spoilerFree());

  /** Rótulo do estado. "FINAL" não é spoiler; o placar é. */
  public readonly statusLabel = computed(
    () => ({ live: 'AO VIVO', finished: 'FINAL', upcoming: 'EM BREVE' })[this.match().status]
  );

  /** `LEV`, `SEN` — a sigla cabe na linha do placar; o nome inteiro, não. */
  public readonly shortA = computed(() => teamShort(this.match().team1));
  public readonly shortB = computed(() => teamShort(this.match().team2));

  /** `Valorant Champions 2024 • MD3`. */
  public readonly format = computed(() => `${ this.match().event.name } • MD${ this.match().bestOf }`);

  public readonly hour = computed(() =>
    formatTime(this.match().date, this._clock.timezone())
  );

  public readonly day = computed(() =>
    formatDay(this.match().date, this._clock.timezone())
  );

  /**
   * A linha sob o placar: o mapa em jogo, ou quando a partida começa.
   *
   * O mapa vem do próprio `IMatch` — o card fechado não busca o detalhe da
   * partida só para escrever três palavras. Com Sem Spoilers o placar de
   * rounds sai, e fica só o nome do mapa: dizer que estão em Bind não entrega
   * quem está ganhando.
   */
  public readonly subline = computed(() => {
    const match = this.match();

    if (this.isUpcoming()) return `${ this.day() } · ${ this.hour() }`;

    const map = match.currentMap;

    if (map === null) return match.event.name;

    return this.spoilerFree() ? map.map : `${ map.map } • ${ map.score1 }-${ map.score2 }`;
  });

  /**
   * O detalhe só é buscado quando o card abre.
   *
   * A grade carrega sete partidas e nenhuma delas precisa de veto, scoreboard
   * ou composição por mapa enquanto está fechada. É a mesma razão de
   * `IMatchDetail` estender `IMatch` em vez de substituí-lo.
   */
  private readonly _detail = computed(() =>
    this.expanded() ? this._catalog.match(this.match().id) : null
  );

  public readonly maps = computed<readonly IMapResult[]>(() => this._detail()?.maps ?? []);

  /**
   * Qual mapa a composição mostra. Abre no **último** — o que está em jogo, ou
   * o que acabou de decidir a série.
   *
   * `linkedSignal` porque o card é reaproveitado: trocar de aba da agenda
   * troca a partida sem destruir o componente, e um signal comum manteria o
   * "mapa 3" escolhido na partida anterior numa série que só teve dois.
   */
  public readonly mapIndex = linkedSignal<readonly IMapResult[], number>({
    source: this.maps,
    computation: (maps) => Math.max(maps.length - 1, 0),
  });

  public readonly selectedMap = computed<IMapResult | null>(
    () => this.maps()[this.mapIndex()] ?? null
  );

  /**
   * Os três maiores ACS **do mapa aberto**, dos dois times juntos.
   *
   * Juntos de propósito: a pergunta é "quem decidiu este mapa", e separar por
   * time responderia "quem decidiu cada lado", que a tira de composição logo
   * acima já deixa clicável, jogador por jogador.
   */
  public readonly highlights = computed<IHighlight[]>(() => {
    const map = this.selectedMap();

    if (map === null) return [];

    const sideOf = (player: IMapPlayer): string =>
      map.composition1.includes(player) ? this.shortA() : this.shortB();

    return mapHighlights(map).map((player) => ({ player, teamShort: sideOf(player) }));
  });

  /**
   * Relativo, com `..` subindo de `schedule/:filter` para `schedule`. Absoluto
   * funcionaria sozinho e navegaria para fora do jogo dentro do Host.
   */
  public readonly matchCenterLink = computed(() => ['..', 'match', this.match().id]);

  /**
   * O torneio não mora sob a agenda, então o caminho sai da **raiz do remote**.
   *
   * Não dá para chegar lá com `..`: a navegação relativa sobe um segmento e
   * para no teto da rota atual, e o segundo `..` viraria literal na URL. Daí o
   * `[relativeTo]` apontando para o token — é o mesmo mount point tanto
   * rodando sozinho quanto federado.
   */
  public readonly eventLink = computed(() => ['event', this.match().event.logo]);

  protected readonly remoteRoot = inject(REMOTE_ROOT_ROUTE);

  public selectMap(index: number): void {
    this.mapIndex.set(index);
  }

  public mapLabel(index: number): string {
    return `Mapa ${ index + 1 }`;
  }

  /** Só o `id` sobe para o shell — mesmo motivo da tira de composição. */
  public openPlayer(highlight: IHighlight): void {
    this._shell.openPlayerProfile(highlight.player.playerId);
  }
}
