/** Jogador numa composição, com os dois números que o card destaca. */
export interface IMatchPlayer {
  id: string;
  nickname: string;
  agent: string;
  /** Chave do agente para `agentAvatar()` — o nome em minúsculas. */
  agentAvatar: string;
  kd: number;
  acs: number;
}

export interface ITeam {
  id: string;
  name: string;
  /** Arquivo em `assets/img/teams`, sem extensão. */
  logo: string;
  score: number;
  winner: boolean;
  /** Composição. Vazia enquanto a partida não começou e o line-up não saiu. */
  roster: readonly IMatchPlayer[];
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

/** Regiões competitivas. Lista fechada — vira filtro e, um dia, segmento. */
export const REGION_FILTERS = ['all', 'americas', 'emea', 'pacific', 'cn'] as const;

export type RegionFilter = (typeof REGION_FILTERS)[number];

export type MatchRegion = Exclude<RegionFilter, 'all'>;

export const REGION_LABELS: Record<RegionFilter, string> = {
  all: 'Todos',
  americas: 'Americas',
  emea: 'EMEA',
  pacific: 'Pacific',
  cn: 'CN',
};

/**
 * O mapa que está em jogo, ou o último decidido.
 *
 * Mora no `IMatch`, e não só no detalhe, porque o card **fechado** o mostra:
 * `Bind • 11-9` é a linha que diz em que pé está a série. Carregar o detalhe
 * inteiro — veto, scoreboard e H2H — para escrever três palavras em cada um
 * dos sete cards da grade seria o oposto do que o detalhe existe para evitar.
 */
export interface IMatchMapSummary {
  map: string;
  /** Rounds, na ordem `team1`–`team2`. */
  score1: number;
  score2: number;
}

export interface IMatch {
  id: string;
  /** ISO local, sem offset: o horário é o do fuso do evento. */
  date: string;
  status: MatchStatus;
  region: MatchRegion;
  event: IEvent;
  /** Melhor de 1, 3 ou 5 — o `MD3` do cabeçalho do card. */
  bestOf: number;
  /** `null` antes de começar: não há mapa em jogo numa partida que não começou. */
  currentMap: IMatchMapSummary | null;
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

function isRegionFilter(value: string): value is RegionFilter {
  return (REGION_FILTERS as readonly string[]).includes(value);
}

/** Mesma política de `filterMatches`: região desconhecida mostra tudo. */
export function filterByRegion(matches: readonly IMatch[], region: string): IMatch[] {
  if (!isRegionFilter(region) || region === 'all') return [...matches];

  return matches.filter((match) => match.region === region);
}

/**
 * Busca por time **ou** jogador, que é o que a barra de filtros promete.
 *
 * Comparação por `includes` em minúsculas, e não por `RegExp`: a query vem do
 * campo de busca, e metacaractere digitado ali (`(`, `*`, `[`) viraria um
 * padrão inválido — ou, pior, um catastrófico.
 */
export function searchMatches(matches: readonly IMatch[], query: string): IMatch[] {
  const needle = query.trim().toLowerCase();

  if (needle.length === 0) return [...matches];

  const hit = (team: ITeam): boolean =>
    team.name.toLowerCase().includes(needle) ||
    team.roster.some((player) => player.nickname.toLowerCase().includes(needle));

  return matches.filter((match) => hit(match.team1) || hit(match.team2));
}

/**
 * Os três filtros da grade, na ordem em que a tela os aplica: estado pela
 * rota, região e busca pelo shell.
 *
 * Existe porque **dois** componentes precisam da mesma lista — a grade, que a
 * desenha, e o cabeçalho dela, que mostra quantas partidas sobraram. Com a
 * composição escrita nos dois, o contador discordaria da lista no dia em que
 * um quarto filtro entrasse em só um deles.
 */
export function visibleMatches(
  matches: IMatch[],
  filter: string,
  region: string,
  query: string
): IMatch[] {
  return searchMatches(filterByRegion(filterMatches(matches, filter), region), query);
}
