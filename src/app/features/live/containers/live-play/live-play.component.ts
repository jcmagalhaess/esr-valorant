import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '../../../../core/i18n/i18n.service';
import { REMOTE_ROOT_ROUTE } from '../../../../core/layout/remote-root-route';
import { RegionFilterComponent } from '../../../../core/region-filter/region-filter.component';
import { SpoilerToggleComponent } from '../../../../core/spoiler-toggle/spoiler-toggle.component';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { MatchCardComponent } from '../../../schedule/components/match-card/match-card.component';
import { CatalogService } from '../../../../core/data/catalog.service';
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
  private readonly _catalog = inject(CatalogService);

  protected readonly remoteRoot = inject(REMOTE_ROOT_ROUTE);

  protected readonly t = inject(I18nService).t;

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
    visibleMatches(
      [...this._catalog.matches()],
      'live-now',
      this._shell.region(),
      this._shell.searchQuery()
    )
  );

  /**
   * Quantas séries estão ao vivo **ignorando os filtros**.
   *
   * É o que separa os dois estados vazios: sem nenhuma ao vivo, o convite é ir
   * para a agenda; com séries ao vivo que os filtros cortaram, mandar a pessoa
   * para a agenda seria responder à pergunta errada.
   *
   * `computed` e não constante de módulo: era `MATCHES.filter(...)` avaliado na
   * importação, e por isso **nenhum dublê conseguia zerá-lo**. Enquanto o
   * fixture tivesse uma partida ao vivo, `filteredOut` era sempre verdadeiro
   * com a lista vazia, e o ramo "Nenhuma série ao vivo agora" — com o convite
   * para a agenda — nunca renderizava. Um estado vazio que ninguém, nem teste
   * nem pessoa, conseguia ver.
   */
  private readonly _liveTotal = computed(() => this._catalog.liveMatches().length);

  protected readonly filteredOut = computed(
    () => this.matches().length === 0 && this._liveTotal() > 0
  );

  /**
   * A **identidade** da lista, e não a lista.
   *
   * `matches` é um `computed` e devolve um array novo a cada recomputação; o
   * `linkedSignal` compara a `source` por referência. Com o array como fonte,
   * qualquer mexida na busca — inclusive uma que não altera o resultado,
   * digitar e apagar — reabria sozinho o painel que a pessoa tinha fechado.
   * Sob Sem Spoilers isso deixa de ser incômodo e vira política: a tela reabre,
   * sem ação de ninguém, o painel que carrega o detalhe da partida.
   *
   * Os ids concatenados mudam quando a lista muda de verdade, e só então.
   */
  private readonly _identity = computed(() => this.matches().map((match) => match.id).join('|'));

  /**
   * A primeira partida ao vivo já vem expandida.
   *
   * `linkedSignal` e não `signal` + `effect`: quando a lista muda de verdade, o
   * id aberto pode ter saído da tela — um painel aberto invisível, e nenhum dos
   * cards visíveis aberto. Aqui a abertura volta para a primeira da lista nova.
   *
   * O retorno é `string | null` porque lista vazia não tem primeiro.
   */
  protected readonly expandedId = linkedSignal<string, string | null>({
    source: this._identity,
    computation: (identity) => identity.split('|')[0] || null,
  });

  protected toggle(id: string): void {
    this.expandedId.update((current) => (current === id ? null : id));
  }
}
