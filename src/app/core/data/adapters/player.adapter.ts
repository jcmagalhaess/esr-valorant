import { MatchRegion, REGION_FILTERS } from '../../../features/schedule/models/match.model';
import {
  ICareerEntry,
  IPlayerDetail,
  IPlayerRecentMatch,
  IRankedPlayer,
} from '../../../shared/models/player.model';
import { IPlayerStats } from '../../../shared/models/stats.model';
import { asArray, asId, asNumber, asOneOf, asString, clamp, get } from '../../../shared/utils/guards';
import { toPercent, toRank, toTeamRef, toTrophies } from './common.adapter';

const RESULTS = ['win', 'loss'] as const;

/** `all` é filtro, não região de jogador — por isso sai da lista aceita aqui. */
const REGIONS = REGION_FILTERS.filter((region): region is MatchRegion => region !== 'all');

/** ACS e K/D não têm escala de barra, mas têm limite físico: acima disso é dado corrompido. */
const MAX_ACS = 600;
const MAX_KD = 10;
const MAX_ADR = 400;

/**
 * As seis estatísticas, cada uma presa à sua faixa fisicamente possível.
 *
 * O teto não é o da escala da barra (essa satura sozinha, em `stats.model`):
 * é o que o jogo permite. KPR 40 não é um jogador excepcional, é dado
 * corrompido, e deixá-lo passar contaminaria qualquer média calculada em cima.
 */
function toStats(value: unknown): IPlayerStats {
  return {
    rating: clamp(asNumber(get(value, 'rating')), 0, 3),
    dpr: clamp(asNumber(get(value, 'dpr')), 0, 2),
    kast: toPercent(get(value, 'kast')),
    impact: clamp(asNumber(get(value, 'impact')), 0, 3),
    adr: clamp(asNumber(get(value, 'adr')), 0, 400),
    kpr: clamp(asNumber(get(value, 'kpr')), 0, 3),
  };
}

function toCareerEntry(value: unknown): ICareerEntry | null {
  const team = toTeamRef(get(value, 'team'));

  if (team === null) return null;

  const from = Math.trunc(asNumber(get(value, 'from'), 2020));
  const rawTo = get(value, 'to');

  // `to` ausente **é** o time atual, e não um dado faltando. Só vira ano
  // quando vem número: `0` ou `null` manteriam a linha dizendo "até 0".
  const to = typeof rawTo === 'number' && Number.isFinite(rawTo) ? Math.trunc(rawTo) : null;

  return {
    team,
    from,
    // Uma passagem não pode terminar antes de começar; invertido, a linha do
    // tempo desenharia uma barra de largura negativa.
    to: to !== null && to < from ? from : to,
    role: asString(get(value, 'role'), '—'),
  };
}

function toRecentMatch(value: unknown): IPlayerRecentMatch | null {
  const matchId = asId(get(value, 'matchId'));
  const opponent = toTeamRef(get(value, 'opponent'));

  if (matchId === null || opponent === null) return null;

  return {
    matchId,
    date: asString(get(value, 'date')),
    opponent,
    result: asOneOf(get(value, 'result'), RESULTS, 'loss'),
    score: asString(get(value, 'score'), '—'),
    map: asString(get(value, 'map'), '—'),
    rating: clamp(asNumber(get(value, 'rating')), 0, 3),
  };
}

/**
 * Uma linha do Weekly Ranking.
 *
 * Passa pela mesma fronteira que o perfil, e não direto do fixture para o
 * componente: era essa exceção que deixava o ranking mostrar números que
 * ninguém validava — e divergir do modal do mesmo jogador.
 */
export function toRankedPlayer(value: unknown): IRankedPlayer | null {
  const id = asId(get(value, 'id'));
  const nickname = asString(get(value, 'nickname'));

  // Sem `id` a linha não abre perfil nenhum; sem nick não há o que listar.
  if (id === null || nickname === '') return null;

  return {
    id,
    rank: toRank(get(value, 'rank')),
    nickname,
    team: asString(get(value, 'team'), '—'),
    // Vazio é resposta válida: a tabela desenha o nome sem transformá-lo em
    // botão, em vez de oferecer um clique que abriria um perfil inexistente.
    teamId: asId(get(value, 'teamId')) ?? '',
    teamName: asString(get(value, 'teamName'), asString(get(value, 'team'), '—')),
    teamLogo: asId(get(value, 'teamLogo')) ?? '',
    // Região fora da lista fechada cai em `americas`, mesma política do perfil
    // de time: um valor novo da API não pode sumir da tabela filtrada. O custo
    // de errar o balde aqui é só de filtro — a região **não é exibida** como
    // fato do jogador, e por isso o fallback não escreve nada falso na tela.
    region: asOneOf(get(value, 'region'), REGIONS, 'americas'),
    // Texto livre: não há lista fechada de países, e inventar uma recusaria o
    // primeiro jogador de um país que ninguém previu. Vazio vira travessão.
    country: asString(get(value, 'country')),
    agent: asString(get(value, 'agent'), '—'),
    agentAvatar: asId(get(value, 'agentAvatar')) ?? '',
    rating: clamp(asNumber(get(value, 'rating')), 0, 3),
    acs: clamp(Math.round(asNumber(get(value, 'acs'))), 0, MAX_ACS),
    kd: clamp(asNumber(get(value, 'kd')), 0, MAX_KD),
    adr: clamp(Math.round(asNumber(get(value, 'adr'))), 0, MAX_ADR),
    kast: toPercent(get(value, 'kast')),
    hs: toPercent(get(value, 'hs')),
  };
}

export function toRanking(value: unknown): IRankedPlayer[] {
  return asArray(value, toRankedPlayer);
}

export function toPlayerDetail(value: unknown): IPlayerDetail | null {
  const id = asId(get(value, 'id'));
  const nickname = asString(get(value, 'nickname'));

  // Sem `id` o perfil não é endereçável e nenhum link para ele funciona; sem
  // nick não há o que pôr no cabeçalho. Qualquer outro campo pode faltar.
  if (id === null || nickname === '') return null;

  const agent = asString(get(value, 'agent'), '—');

  return {
    id,
    nickname,
    realName: asString(get(value, 'realName')),
    country: asString(get(value, 'country')),
    agent,
    // Nome de agente fora da forma segura cai em string vazia e o avatar
    // mostra iniciais — nunca uma URL torta num `[src]`.
    agentAvatar: asId(get(value, 'agentAvatar')) ?? '',
    age: clamp(Math.trunc(asNumber(get(value, 'age'))), 0, 99),
    team: toTeamRef(get(value, 'team')),
    stats: toStats(get(value, 'stats')),
    trophies: toTrophies(get(value, 'trophies')),
    recent: asArray(get(value, 'recent'), toRecentMatch),
    career: asArray(get(value, 'career'), toCareerEntry),
  };
}
