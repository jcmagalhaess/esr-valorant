import { Injectable } from '@angular/core';
import { matchDetailPayload } from '../../features/schedule/data/match-detail.fixture';
import { MATCHES } from '../../features/schedule/data/schedule.fixture';
import { IMatchDetail } from '../../features/schedule/models/match-detail.model';
import { IMatch } from '../../features/schedule/models/match.model';
import { IEventDetail, IEventSummary } from '../../shared/models/event.model';
import { IPlayerDetail, IRankedPlayer } from '../../shared/models/player.model';
import { ITeamDetail, ITeamRankingRow } from '../../shared/models/team.model';
import { toEventDetail, toEventSummaries } from './adapters/event.adapter';
import { toMatchDetail } from './adapters/match-detail.adapter';
import { toPlayerDetail, toRanking } from './adapters/player.adapter';
import { toTeamDetail, toTeamRanking } from './adapters/team.adapter';
import { eventsPayload, findEventDetail } from './events.fixture';
import { findPlayerDetail } from './players.fixture';
import { rankingPayload } from './players.registry';
import { findTeamDetail, teamRankingPayload } from './teams.fixture';

/** O ranking semanal mostra um pódio e uma lista compacta: cinco bastam. */
const RANKING_SIZE = 5;

/**
 * Onde as telas de detalhe buscam dado. **A emenda com a API.**
 *
 * Hoje cada método lê um fixture e passa pelo adapter correspondente. Quando o
 * endpoint existir, o que muda é só o miolo destes quatro métodos: fixture sai,
 * `HttpClient` entra, o adapter continua sendo o mesmo e **nenhum componente
 * muda** — todos recebem `IPlayerDetail | null`, não a resposta crua.
 *
 * Síncrono de propósito, e não `Observable`. Fingir assincronia agora
 * espalharia `| null` e estados de carregamento por quatro telas sem nada
 * carregando de verdade; quando a rede entrar, o tipo de retorno muda aqui e o
 * compilador aponta cada chamador. É um refactor dirigido pelo TypeScript, que
 * é melhor que um contrato assíncrono inventado antes da hora.
 *
 * `null` é resposta válida em todos eles: id que não casa com nada é link
 * velho ou URL digitada à mão, e a tela degrada para "não encontrado" em vez
 * de 404 — mesma política do `:filter` desconhecido.
 */
@Injectable({ providedIn: 'root' })
export class CatalogService {
  public player(id: string): IPlayerDetail | null {
    return toPlayerDetail(findPlayerDetail(id));
  }

  /**
   * O Weekly Ranking, pela mesma porta que o perfil.
   *
   * Antes a sidebar importava um fixture direto, sem passar por adapter — era
   * a única tela fora desta fronteira, e foi exatamente onde os números
   * passaram a divergir do modal do mesmo jogador. O ranking é um recorte da
   * lista única de `players.registry.ts`, então abrir o perfil de quem está no
   * pódio mostra o mesmo rating que o pódio mostrou.
   */
  public ranking(limit: number = RANKING_SIZE): IRankedPlayer[] {
    return toRanking(rankingPayload(limit));
  }

  /**
   * A tabela cheia da aba Statistics.
   *
   * Mesmo payload e mesmo adapter do Weekly Ranking, sem corte: é o que mantém
   * o rating que a sidebar mostra, o que a tabela ordena e o que o modal do
   * jogador abre como **o mesmo número**. Um método separado, e não
   * `ranking(999)` espalhado pelos componentes, porque "a lista inteira" é uma
   * pergunta de domínio e não um limite mágico digitado na tela.
   */
  public playerStats(): IRankedPlayer[] {
    return toRanking(rankingPayload());
  }

  /**
   * O Global Ranking de times.
   *
   * Deriva dos mesmos recortes que `team()` entrega ao perfil, então clicar num
   * time do ranking abre um perfil cujo aproveitamento e cujo elenco batem com
   * a linha que foi clicada.
   */
  public teamRanking(): ITeamRankingRow[] {
    return toTeamRanking(teamRankingPayload());
  }

  public team(id: string): ITeamDetail | null {
    return toTeamDetail(findTeamDetail(id));
  }

  public event(id: string): IEventDetail | null {
    return toEventDetail(findEventDetail(id));
  }

  /** Os torneios conhecidos, no recorte que uma lista mostra. */
  public events(): IEventSummary[] {
    return toEventSummaries(eventsPayload());
  }

  /**
   * As partidas da agenda. **A porta única para a lista.**
   *
   * Existe porque a Live Play importava `MATCHES` direto do módulo de fixture,
   * e era a única das cinco telas fora desta fronteira. Duas consequências
   * disso: ela não acompanharia quando o endpoint chegasse — o miolo que muda
   * é o **daqui** —, e nenhum teste conseguia lhe dar outra lista, o que
   * deixava o estado vazio dela inalcançável, inclusive numa inspeção manual.
   *
   * Devolve a referência da agenda de propósito, como `filterMatches` já faz:
   * copiar aqui daria a ilusão de imutabilidade sem entregá-la, porque os
   * objetos de dentro continuariam compartilhados.
   */
  public matches(): readonly IMatch[] {
    return MATCHES;
  }

  /**
   * As séries em andamento agora.
   *
   * Recorte de domínio, e não um `filter` espalhado pelas telas: "o que está
   * ao vivo" é a mesma pergunta no Play Now, na aba Live now e na tela Live
   * Play, e as três precisam responder igual.
   */
  public liveMatches(): readonly IMatch[] {
    return MATCHES.filter((match) => match.status === 'live');
  }

  /**
   * A base vem da agenda já validada; só o detalhe passa pelo adapter.
   *
   * Revalidar times e placar aqui abriria a porta para a grade e o Match
   * Center discordarem sobre a mesma partida.
   */
  public match(id: string): IMatchDetail | null {
    const base = MATCHES.find((match) => match.id === id);

    if (base === undefined) return null;

    return toMatchDetail(base, matchDetailPayload(base));
  }
}
