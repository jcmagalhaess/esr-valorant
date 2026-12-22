import { MatchRegion } from '../../features/schedule/models/match.model';
import { ITrophy } from './trophy.model';

/** O mínimo para desenhar um time clicável em qualquer tela. */
export interface ITeamRef {
  id: string;
  name: string;
  /** Arquivo em `assets/img/teams`, sem extensão. */
  logo: string;
}

/**
 * Siglas, porque "EDward Gaming" não cabe na lista compacta do ranking nem no
 * rodapé de um card de transferência.
 *
 * Tabela explícita e não iniciais automáticas: `G2 Esports` viraria `GE` e
 * `LOUD GC` viraria `LG`, que não é como ninguém escreve esses times.
 */
const TEAM_SHORT: Record<string, string> = {
  leviatan: 'LEV',
  sentinels: 'SEN',
  'g2-esports': 'G2',
  'loud-gc': 'LOUD',
  'mibr-gc': 'MIBR',
  fnatic: 'FNC',
  'team-heretics': 'TH',
  'paper-rex': 'PRX',
  drx: 'DRX',
  'edward-gaming': 'EDG',
  'bilibili-gaming': 'BLG',
  'team-liquid-brazil': 'TL',
  'tbs-gc': 'TBS',
};

/** Time fora da tabela cai nas iniciais das palavras, que erra bonito em vez de estourar. */
export function teamShort(team: Pick<ITeamRef, 'id' | 'name'>): string {
  // `Object.hasOwn`, e não indexar direto: `constructor` é tudo minúscula e
  // passa por `asId`, então um id assim chega aqui vindo da API — e vem do
  // prototype como função, que é truthy e escapa do `??`. A sigla da linha
  // viraria `function Object() { [native code] }`. Mesma política de
  // `agentAvatar()` e de `get()`, pelo mesmo motivo: o valor vem do dado.
  if (Object.hasOwn(TEAM_SHORT, team.id)) return TEAM_SHORT[team.id];

  return team.name
    .split(' ')
    .map((word) => word.charAt(0))
    .join('')
    .slice(0, 4)
    .toUpperCase();
}

/** Jogador na roster strip, já com os números que a tira e a comparação usam. */
export interface IRosterSlot {
  playerId: string;
  nickname: string;
  agent: string;
  /** Chave do agente para `agentAvatar()` — o nome em minúsculas. */
  agentAvatar: string;
  /** Função no time: Duelista, Controlador, Sentinela, Iniciador, IGL. */
  role: string;
  rating: number;
  /**
   * ACS e K/D **daquele recorte**.
   *
   * Moram no slot, e não só no registro de jogadores, porque a comparação de
   * lines pergunta pela média do elenco num split — ir buscar a linha de
   * temporada de cada um devolveria o jogador de hoje em todas as colunas, e
   * as duas lines dariam exatamente o mesmo número.
   */
  acs: number;
  kd: number;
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
  /** Seguro para URL e para `track`: `2026-split-2`. */
  id: string;
  /** Rótulo do dropdown: `2026 · Split 2`. */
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

/**
 * Uma linha do Global Ranking de times.
 *
 * Tipo próprio, e não `ITeamDetail` recortado: o ranking lista todo mundo, e
 * carregar troféus, map pool e dois recortes de elenco por time para escrever
 * uma posição e duas métricas seria pagar o detalhe inteiro vezes o número de
 * times. É a mesma razão de `IEventSummary` existir ao lado de `IEventDetail`.
 *
 * O elenco vem junto porque a linha o desenha **clicável** — é o atalho de
 * Ranking → Jogador que a tela promete, e ele é do recorte atual, não de uma
 * média histórica.
 */
export interface ITeamRankingRow {
  team: ITeamRef;
  /** `LEV`, `SEN` — o badge da linha. */
  short: string;
  position: number;
  /** `null` quando não há recorte anterior: aí a variação é "novo", e não "manteve". */
  previousPosition: number | null;
  region: MatchRegion;
  /** Percentual inteiro, do recorte atual. */
  winRate: number;
  /** Rating médio do elenco atual, duas casas. */
  rating: number;
  /** O recorte de onde saem elenco e números — é o split que o perfil abre. */
  splitId: string;
  roster: readonly IRosterSlot[];
}

/** O que a comparação de lines coloca lado a lado. */
export interface ILineAverages {
  /** Do split, não do elenco: aproveitamento é do time. */
  winRate: number;
  rating: number;
  acs: number;
  kd: number;
}

/**
 * Média do elenco de um recorte.
 *
 * Função pura, fora do componente: é a conta que a tela de comparação mostra
 * em barra, e testá-la não deveria exigir montar um `TestBed`. Elenco vazio
 * devolve zeros em vez de `NaN` — `width: NaN%` some da tela sem erro no
 * console, que é o tipo de bug caro de achar.
 */
export function lineAverages(split: ITeamSplit): ILineAverages {
  const size = split.roster.length;

  if (size === 0) return { winRate: split.winRate, rating: 0, acs: 0, kd: 0 };

  const sum = (pick: (slot: IRosterSlot) => number): number =>
    split.roster.reduce((total, slot) => total + pick(slot), 0);

  return {
    winRate: split.winRate,
    rating: Number((sum((slot) => slot.rating) / size).toFixed(2)),
    acs: Math.round(sum((slot) => slot.acs) / size),
    kd: Number((sum((slot) => slot.kd) / size).toFixed(2)),
  };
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
