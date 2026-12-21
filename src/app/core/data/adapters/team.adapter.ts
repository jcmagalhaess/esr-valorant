import { MatchRegion, REGION_FILTERS } from '../../../features/schedule/models/match.model';
import {
  IMapStat,
  IRosterSlot,
  ITeamDetail,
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
