export interface ITeam {
  name: string;
  /** Arquivo em `assets/img/teams`, sem extensão. */
  logo: string;
  score: number;
  winner: boolean;
}

export interface IEvent {
  name: string;
  /** Arquivo em `assets/img/events`, sem extensão. */
  logo: string;
}

/**
 * Um estado só, e não os pares `live`/`finished` que podem se contradizer —
 * é o que torna o filtro das abas uma comparação direta.
 */
export type MatchStatus = 'live' | 'finished' | 'upcoming';

export interface IMatch {
  /** ISO local, sem offset: o horário é o do fuso do evento. */
  date: string;
  status: MatchStatus;
  event: IEvent;
  team1: ITeam;
  team2: ITeam;
}

/** Valores de `:filter` aceitos pela rota, na ordem em que aparecem nas abas. */
export const MATCH_FILTERS = ['all', 'live-now', 'upcoming', 'results'] as const;

export type MatchFilter = (typeof MATCH_FILTERS)[number];

const BY_FILTER: Record<Exclude<MatchFilter, 'all'>, MatchStatus> = {
  'live-now': 'live',
  upcoming: 'upcoming',
  results: 'finished',
};

function isMatchFilter(value: string): value is MatchFilter {
  return (MATCH_FILTERS as readonly string[]).includes(value);
}

export function filterMatches(matches: IMatch[], filter: string): IMatch[] {
  // A checagem contra a lista fechada vem antes de indexar `BY_FILTER`, e não é
  // só estilo. `filter` vem da URL, e indexar um objeto com ela alcança o que
  // está no prototype: `constructor`, `toString` e `__proto__` devolvem valor
  // truthy, o que fazia a função entrar no ramo de filtragem e comparar
  // `status` contra uma função — lista vazia em vez das "todas" prometidas aqui.
  if (!isMatchFilter(filter) || filter === 'all') return matches;

  return matches.filter((match) => match.status === BY_FILTER[filter]);
}
