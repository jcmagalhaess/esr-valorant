import { MatchRegion } from '../../features/schedule/models/match.model';
import { ITrophy } from './trophy.model';

/** O mínimo para desenhar um time clicável em qualquer tela. */
export interface ITeamRef {
  id: string;
  name: string;
  /** Arquivo em `assets/img/teams`, sem extensão. */
  logo: string;
}

/** Jogador na roster strip, já com o número que a tira destaca. */
export interface IRosterSlot {
  playerId: string;
  nickname: string;
  agent: string;
  /** Arquivo em `assets/img/agents`, sem extensão. */
  agentAvatar: string;
  /** Função no time: Duelista, Controlador, Sentinela, Iniciador, IGL. */
  role: string;
  rating: number;
}

export interface IMapStat {
  /** Nome do mapa, como aparece no veto. */
  map: string;
  /** Percentual inteiro, 0 a 100. */
  winRate: number;
  played: number;
}

export interface ITeamRecentMatch {
  /** Casa com `IMatch.id` quando a partida está na agenda — é o que liga Time → Match Center. */
  matchId: string;
  date: string;
  opponent: ITeamRef;
  result: 'win' | 'loss';
  /** `13-8`, já montado: o placar de série e o de mapa têm formatos diferentes. */
  score: string;
  event: string;
}

/**
 * Um recorte de elenco no tempo.
 *
 * O time existe há anos; o elenco e o meta não. Sem este corte, "win rate" e
 * "map pool" misturam duas lines diferentes num número só, que é exatamente a
 * pergunta que a tela deveria responder — por isso o dropdown de Ano/Split
 * troca **todos** os números, e não só o roster.
 */
export interface ITeamSplit {
  /** Seguro para URL e para `track`: `2026-s1`. */
  id: string;
  /** Rótulo do dropdown: `2026 · Stage 1`. */
  label: string;
  year: number;
  roster: readonly IRosterSlot[];
  mapPool: readonly IMapStat[];
  worldRank: number;
  /** Melhor posição já alcançada **até** este split. */
  peakRank: number;
  /** Percentual inteiro. */
  winRate: number;
  /** Uma casa decimal: a diferença entre 23.4 e 23.9 anos é o que o campo serve para mostrar. */
  averageAge: number;
  recent: readonly ITeamRecentMatch[];
}

export interface ITeamDetail {
  id: string;
  name: string;
  logo: string;
  region: MatchRegion;
  trophies: readonly ITrophy[];
  /** Mais recente primeiro — é o split que abre por padrão. */
  splits: readonly ITeamSplit[];
}

export function findSplit(team: ITeamDetail, splitId: string): ITeamSplit | null {
  return team.splits.find((split) => split.id === splitId) ?? null;
}

/**
 * Split que abre: o pedido, se existir, senão o mais recente.
 *
 * Degrada em vez de 404 — mesma política do `:filter` desconhecido. Um link
 * velho para um split que saiu do recorte abre o time no estado atual, que é
 * o que a pessoa queria ver de qualquer forma.
 */
export function resolveSplit(team: ITeamDetail, splitId: string | null): ITeamSplit | null {
  if (splitId !== null) {
    const asked = findSplit(team, splitId);

    if (asked) return asked;
  }

  return team.splits[0] ?? null;
}
