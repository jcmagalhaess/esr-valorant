import { MatchRegion, REGION_FILTERS } from '../../../features/schedule/models/match.model';
import {
  IMapStat,
  IRosterSlot,
  ITeamDetail,
  ITeamRankingRow,
  ITeamRecentMatch,
  ITeamSplit,
} from '../../../shared/models/team.model';
import { asArray, asId, asNumber, asOneOf, asString, clamp, get } from '../../../shared/utils/guards';
import { toPercent, toRank, toTeamRef, toTrophies } from './common.adapter';

const RESULTS = ['win', 'loss'] as const;

/** `all` é filtro, não região de time — por isso sai da lista aceita aqui. */
const REGIONS = REGION_FILTERS.filter((region): region is MatchRegion => region !== 'all');

function toRosterSlot(value: unknown): IRosterSlot | null {
  const playerId = asId(get(value, 'playerId'));
  const nickname = asString(get(value, 'nickname'));

  if (playerId === null || nickname === '') return null;

  return {
    playerId,
    nickname,
    agent: asString(get(value, 'agent'), '—'),
    agentAvatar: asId(get(value, 'agentAvatar')) ?? '',
    role: asString(get(value, 'role'), '—'),
    rating: clamp(asNumber(get(value, 'rating')), 0, 3),
    // Mesmos tetos do ranking: acima disso não é um elenco excepcional, é dado
    // corrompido — e a média da line sairia junto.
    acs: clamp(Math.round(asNumber(get(value, 'acs'))), 0, 600),
    kd: clamp(asNumber(get(value, 'kd')), 0, 10),
  };
}

function toMapStat(value: unknown): IMapStat | null {
  const map = asString(get(value, 'map'));

  if (map === '') return null;

  return {
    map,
    winRate: toPercent(get(value, 'winRate')),
    played: Math.max(Math.trunc(asNumber(get(value, 'played'))), 0),
  };
}

function toTeamRecentMatch(value: unknown): ITeamRecentMatch | null {
  const matchId = asId(get(value, 'matchId'));
  const opponent = toTeamRef(get(value, 'opponent'));

  if (matchId === null || opponent === null) return null;

  return {
    matchId,
    date: asString(get(value, 'date')),
    opponent,
    result: asOneOf(get(value, 'result'), RESULTS, 'loss'),
    score: asString(get(value, 'score'), '—'),
    event: asString(get(value, 'event')),
  };
}

function toSplit(value: unknown): ITeamSplit | null {
  const id = asId(get(value, 'id'));

  // O `id` do split vira valor do dropdown e, um dia, query param. Sem ele não
  // há como voltar para este recorte.
  if (id === null) return null;

  const worldRank = toRank(get(value, 'worldRank'));
  const peakRank = toRank(get(value, 'peakRank'));

  return {
    id,
    label: asString(get(value, 'label'), id),
    year: Math.trunc(asNumber(get(value, 'year'), 2026)),
    roster: asArray(get(value, 'roster'), toRosterSlot),
    mapPool: asArray(get(value, 'mapPool'), toMapStat),
    worldRank,
    // Pico é o **melhor** já alcançado, e ranking melhor é número menor. Um
    // pico pior que a posição atual é contradição na origem, e exibi-la daria
    // "#4 · pico #9" — a tela viraria a fonte do erro em vez do dado.
    peakRank: Math.min(peakRank, worldRank),
    winRate: toPercent(get(value, 'winRate')),
    // Uma casa decimal, e não `Math.round`: 23.4 e 23.9 são a diferença que o
    // campo existe para mostrar.
    averageAge: clamp(Math.round(asNumber(get(value, 'averageAge')) * 10) / 10, 0, 99),
    recent: asArray(get(value, 'recent'), toTeamRecentMatch),
  };
}

/**
 * Uma linha do Global Ranking.
 *
 * `previousPosition` ausente **é** "entrou agora", e não "manteve": tratar como
 * zero faria `positionMove` desenhar `▲ +N` gigante para todo time sem recorte
 * anterior. É a mesma regra do quadro de posições do torneio, pela mesma razão.
 */
function toTeamRankingRow(value: unknown): ITeamRankingRow | null {
  const team = toTeamRef(get(value, 'team'));

  // Sem time a linha não tem sujeito: nem nome para mostrar, nem perfil para
  // abrir no clique.
  if (team === null) return null;

  const previous = get(value, 'previousPosition');

  return {
    team,
    short: asString(get(value, 'short'), team.name.slice(0, 4).toUpperCase()),
    position: toRank(get(value, 'position')),
    previousPosition:
      typeof previous === 'number' && Number.isFinite(previous)
        ? Math.max(Math.trunc(previous), 1)
        : null,
    region: asOneOf(get(value, 'region'), REGIONS, 'americas'),
    winRate: toPercent(get(value, 'winRate')),
    rating: clamp(asNumber(get(value, 'rating')), 0, 3),
    // `splitId` vira o recorte que o perfil abre. Sem ele, `resolveSplit` cai
    // no mais recente, que é o padrão correto — e não um 404.
    splitId: asId(get(value, 'splitId')) ?? '',
    roster: asArray(get(value, 'roster'), toRosterSlot),
  };
}

/**
 * Ordenado **aqui**, e não na tela.
 *
 * Depender da ordem em que a origem mandou faria o ranking abrir com o lanterna
 * no topo no dia em que a API mudasse de humor — e a posição exibida ao lado do
 * nome continuaria certa, o que esconderia o erro por semanas.
 */
export function toTeamRanking(value: unknown): ITeamRankingRow[] {
  return asArray(value, toTeamRankingRow).sort(
    (a, b) => a.position - b.position || b.rating - a.rating
  );
}

export function toTeamDetail(value: unknown): ITeamDetail | null {
  const id = asId(get(value, 'id'));
  const name = asString(get(value, 'name'));

  if (id === null || name === '') return null;

  const splits = asArray(get(value, 'splits'), toSplit);

  return {
    id,
    name,
    logo: asId(get(value, 'logo')) ?? '',
    region: asOneOf(get(value, 'region'), REGIONS, 'americas'),
    trophies: toTrophies(get(value, 'trophies')),
    // Mais recente primeiro: é o split que o dropdown abre por padrão, e
    // depender da ordem em que a origem mandou faria a tela abrir em 2023
    // quando a API mudasse de humor.
    splits: [...splits].sort((a, b) => b.year - a.year || b.id.localeCompare(a.id)),
  };
}
