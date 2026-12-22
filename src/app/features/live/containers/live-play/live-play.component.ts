import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { REMOTE_ROOT_ROUTE } from '../../../../core/layout/remote-root-route';
import { RegionFilterComponent } from '../../../../core/region-filter/region-filter.component';
import { SpoilerToggleComponent } from '../../../../core/spoiler-toggle/spoiler-toggle.component';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { MatchCardComponent } from '../../../schedule/components/match-card/match-card.component';
import { MATCHES } from '../../../schedule/data/schedule.fixture';
import { IMatch, visibleMatches } from '../../../schedule/models/match.model';

/**
 * A aba Live Play: só as séries em andamento, a primeira já aberta.
 *
 * **Reusa `app-match-card`**, e não desenha um card próprio. O cabeçalho que o
 * pedido descreve — pulso, placar sob Sem Spoilers, mapa e liga — e a área
 * expandida — composição por mapa, destaques de K/D & ACS e o botão do Match
 * Center — são exatamente o que aquele card já faz na agenda. Um segundo card
 * ao vivo significaria duas respostas para "qual o placar": a mesma classe de
 * divergência que `players.registry` e `maps.fixture` existem para fechar, só
 * que em pixels.
 *
 * O que esta tela acrescenta é o **recorte** (`live-now`) e a regra de abertura:
 * na agenda nenhum card nasce aberto, aqui o primeiro nasce.
 */
@Component({
  selector: 'app-live-play',
  standalone: true,
  imports: [RouterLink, MatchCardComponent, RegionFilterComponent, SpoilerToggleComponent],
  templateUrl: './live-play.component.html',
  styleUrl: './live-play.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LivePlayComponent {
  private readonly _shell = inject(ShellStateService);

  protected readonly remoteRoot = inject(REMOTE_ROOT_ROUTE);

  /** Para o estado vazio: "não há série ao vivo" é diferente de "ligue a agenda". */
  protected readonly scheduleLink = ['schedule'];

  /**
   * As séries ao vivo, pelos mesmos filtros da agenda.
   *
   * `visibleMatches` com `live-now` fixo: o estado não vem da rota aqui — é a
   * identidade da tela —, mas região e busca continuam sendo os do shell, que
   * é o que faz a aba responder à topbar como as outras três.
   */
  protected readonly matches = computed<IMatch[]>(() =>
    visibleMatches(MATCHES, 'live-now', this._shell.region(), this._shell.searchQuery())
  );

  /**
   * Quantas séries estão ao vivo **ignorando os filtros**.
   *
   * É o que separa os dois estados vazios: sem nenhuma ao vivo, o convite é ir
   * para a agenda; com séries ao vivo que os filtros cortaram, mandar a pessoa
   * para a agenda seria responder à pergunta errada.
   */
  private readonly _liveTotal = MATCHES.filter((match) => match.status === 'live').length;

  protected readonly filteredOut = computed(
    () => this.matches().length === 0 && this._liveTotal > 0
  );

  /**
   * A primeira partida ao vivo já vem expandida.
   *
   * `linkedSignal` e não `signal` + `effect`: a lista muda quando a busca ou a
   * região mudam, e um signal comum manteria aberto o id de uma partida que
   * acabou de sair da tela — um painel aberto invisível, e nenhum dos cards
   * visíveis aberto. Aqui, toda vez que a lista muda, a abertura volta para a
   * primeira da lista nova.
   *
   * O retorno é `string | null` porque lista vazia não tem primeiro.
   */
  protected readonly expandedId = linkedSignal<readonly IMatch[], string | null>({
    source: this.matches,
    computation: (matches) => matches[0]?.id ?? null,
  });

  protected toggle(id: string): void {
    this.expandedId.update((current) => (current === id ? null : id));
  }
}
