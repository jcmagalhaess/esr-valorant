import { ITeamRef } from '../../../shared/models/team.model';
import { IMatch } from './match.model';

/**
 * Quem agiu num passo do veto.
 *
 * `server` existe porque o último mapa não é escolhido por ninguém: é o que
 * sobra. Marcá-lo como `decider` do servidor evita escrever "LOUD escolheu"
 * num passo em que LOUD não escolheu nada.
 */
export type VetoSide = 'team1' | 'team2' | 'server';

export type VetoAction = 'ban' | 'pick' | 'decider';

export interface IVetoStep {
  /** 1-based: o log é numerado na tela, e começar em 0 confundiria. */
  order: number;
  side: VetoSide;
  action: VetoAction;
  map: string;
}

/** Uma linha do scoreboard, no vocabulário do HLTV. */
export interface IScoreboardRow {
  playerId: string;
  nickname: string;
  agent: string;
  agentAvatar: string;
  kills: number;
  deaths: number;
  assists: number;
  adr: number;
  /** Percentual inteiro. */
  kast: number;
  rating: number;
}

/**
 * O mínimo para desenhar um retrato de agente clicável.
 *
 * Existe para a tira de composição aceitar tanto o elenco da série quanto a
 * escalação de um mapa sem duas versões do mesmo componente.
 */
export interface IAgentPick {
  playerId: string;
  nickname: string;
  agent: string;
  /** Chave do agente para `agentAvatar()` — o nome em minúsculas. */
  agentAvatar: string;
}

/**
 * Um jogador na composição de **um mapa**.
 *
 * Separado de `IScoreboardRow`: a linha do scoreboard é o acumulado da série,
 * e esta é a de um mapa só. O agente é a diferença que importa — ele é escolha
 * **por mapa**, e uma composição de série mostraria Jett em Icebox para quem
 * só joga Jett em Ascent.
 */
export interface IMapPlayer extends IAgentPick {
  kills: number;
  deaths: number;
  acs: number;
}

export interface IMapResult {
  map: string;
  /** Placar de rounds daquele mapa. */
  score1: number;
  score2: number;
  /** As cinco escolhas de cada lado **naquele** mapa. */
  composition1: readonly IMapPlayer[];
  composition2: readonly IMapPlayer[];
}

/** Os três maiores ACS de um mapa, dos dois lados juntos. */
export function mapHighlights(map: IMapResult, limit = 3): IMapPlayer[] {
  return [...map.composition1, ...map.composition2]
    .sort((a, b) => b.acs - a.acs)
    .slice(0, limit);
}

/** Uma partida anterior entre os mesmos dois times. */
export interface IHeadToHeadMatch {
  matchId: string;
  date: string;
  event: string;
  /** Placar de série, na ordem `team1`–`team2` da partida atual, não da antiga. */
  score1: number;
  score2: number;
  /** `null` para empate de série, que existe em formato de liga. */
  winnerId: string | null;
}

export interface IHeadToHead {
  team1: ITeamRef;
  team2: ITeamRef;
  wins1: number;
  wins2: number;
  draws: number;
  matches: readonly IHeadToHeadMatch[];
}

/**
 * A partida com tudo o que o Match Center mostra.
 *
 * Estende `IMatch` em vez de substituí-lo: a grade da agenda carrega dezenas
 * de partidas e não precisa de scoreboard nem de veto. Pagar isso em toda
 * listagem seria desperdício puro — e, com API, uma resposta ordens de
 * grandeza maior.
 */
export interface IMatchDetail extends IMatch {
  /** Melhor de 1, 3 ou 5. */
  bestOf: number;
  veto: readonly IVetoStep[];
  maps: readonly IMapResult[];
  /** Vazio enquanto a partida não começou: não há estatística de jogo que não houve. */
  scoreboard1: readonly IScoreboardRow[];
  scoreboard2: readonly IScoreboardRow[];
  h2h: IHeadToHead;
}

/** `K-D` como o HLTV escreve, com o `+/-` separado para poder colorir. */
export function killDifference(row: IScoreboardRow): number {
  return row.kills - row.deaths;
}

/**
 * Ordena o scoreboard por rating, do melhor para o pior.
 *
 * É assim que o HLTV ordena, e não pela ordem do roster: quem abre a tela
 * quer saber quem decidiu a partida, e varrer cinco linhas atrás do maior
 * número é trabalho que a ordenação já resolve.
 */
export function byRating(rows: readonly IScoreboardRow[]): IScoreboardRow[] {
  return [...rows].sort((a, b) => b.rating - a.rating);
}
