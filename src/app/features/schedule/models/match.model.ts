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

export function filterMatches(matches: IMatch[], filter: string): IMatch[] {
  if (filter === 'all') return matches;

  const status = BY_FILTER[filter as Exclude<MatchFilter, 'all'>];

  // Um filtro desconhecido na URL não derruba a tela: mostra tudo.
  return status ? matches.filter((match) => match.status === status) : matches;
}
