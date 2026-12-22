import {
  IHeadToHead,
  IHeadToHeadMatch,
  IMapPlayer,
  IMapResult,
  IMatchDetail,
  IScoreboardRow,
  IVetoStep,
  VetoAction,
  VetoSide,
} from '../../../features/schedule/models/match-detail.model';
import { IMatch } from '../../../features/schedule/models/match.model';
import { asArray, asId, asNumber, asOneOf, asString, clamp, get } from '../../../shared/utils/guards';
import { toPercent } from './common.adapter';

const SIDES: readonly VetoSide[] = ['team1', 'team2', 'server'];
const ACTIONS: readonly VetoAction[] = ['ban', 'pick', 'decider'];

function toVetoStep(value: unknown): IVetoStep | null {
  const map = asString(get(value, 'map'));

  if (map === '') return null;

  return {
    order: Math.max(Math.trunc(asNumber(get(value, 'order'), 1)), 1),
    side: asOneOf(get(value, 'side'), SIDES, 'server'),
    action: asOneOf(get(value, 'action'), ACTIONS, 'ban'),
    map,
  };
}

function toScoreboardRow(value: unknown): IScoreboardRow | null {
  const playerId = asId(get(value, 'playerId'));
  const nickname = asString(get(value, 'nickname'));

  if (playerId === null || nickname === '') return null;

  return {
    playerId,
    nickname,
    agent: asString(get(value, 'agent'), '—'),
    agentAvatar: asId(get(value, 'agentAvatar')) ?? '',
    // Contagens são inteiros não negativos. Um `-2` em mortes inverteria o
    // sinal do K-D e pintaria de verde uma linha ruim.
    kills: Math.max(Math.trunc(asNumber(get(value, 'kills'))), 0),
    deaths: Math.max(Math.trunc(asNumber(get(value, 'deaths'))), 0),
    assists: Math.max(Math.trunc(asNumber(get(value, 'assists'))), 0),
    adr: clamp(Math.round(asNumber(get(value, 'adr'))), 0, 999),
    kast: toPercent(get(value, 'kast')),
    rating: clamp(asNumber(get(value, 'rating')), 0, 3),
  };
}

/** Série é melhor de ímpar. Par vem de dado corrompido e o veto não fecharia. */
function toBestOf(value: unknown): number {
  const raw = Math.trunc(asNumber(value, 3));

  return raw === 1 || raw === 5 ? raw : 3;
}

/** Um jogador na composição de um mapa. Sem `playerId` não há perfil para abrir. */
function toMapPlayer(value: unknown): IMapPlayer | null {
  const playerId = asId(get(value, 'playerId'));
  const nickname = asString(get(value, 'nickname'));

  if (playerId === null || nickname === '') return null;

  return {
    playerId,
    nickname,
    agent: asString(get(value, 'agent'), '—'),
    agentAvatar: asId(get(value, 'agentAvatar')) ?? '',
    kills: Math.max(Math.trunc(asNumber(get(value, 'kills'))), 0),
    deaths: Math.max(Math.trunc(asNumber(get(value, 'deaths'))), 0),
    acs: clamp(Math.round(asNumber(get(value, 'acs'))), 0, 600),
  };
}

function toMapResult(value: unknown): IMapResult | null {
  const map = asString(get(value, 'map'));

  if (map === '') return null;

  return {
    map,
    score1: Math.max(Math.trunc(asNumber(get(value, 'score1'))), 0),
    score2: Math.max(Math.trunc(asNumber(get(value, 'score2'))), 0),
    composition1: asArray(get(value, 'composition1'), toMapPlayer),
    composition2: asArray(get(value, 'composition2'), toMapPlayer),
  };
}

function toH2HMatch(value: unknown): IHeadToHeadMatch | null {
  const matchId = asId(get(value, 'matchId'));

  if (matchId === null) return null;

  return {
    matchId,
    date: asString(get(value, 'date')),
    event: asString(get(value, 'event')),
    score1: Math.max(Math.trunc(asNumber(get(value, 'score1'))), 0),
    score2: Math.max(Math.trunc(asNumber(get(value, 'score2'))), 0),
    winnerId: asId(get(value, 'winnerId')),
  };
}

/**
 * Detalhe sobre a partida que a agenda já conhece.
 *
 * Recebe o `IMatch` em vez de remontá-lo do cru: times, placar e estado já
 * vieram validados pela agenda, e revalidá-los aqui abriria a porta para as
 * duas telas discordarem sobre a mesma partida.
 *
 * O H2H é derivado, e não lido: `wins1`/`wins2` contados a partir das partidas
 * é um número que não tem como divergir da lista logo abaixo dele. Lê-los da
 * origem permitiria "LOUD lidera 3-1" acima de uma lista com dois jogos.
 */
export function toMatchDetail(base: IMatch, value: unknown): IMatchDetail {
  const h2hMatches = asArray(get(get(value, 'h2h'), 'matches'), toH2HMatch);

  let wins1 = 0;
  let wins2 = 0;
  let draws = 0;

  for (const match of h2hMatches) {
    if (match.winnerId === base.team1.id) wins1 += 1;
    else if (match.winnerId === base.team2.id) wins2 += 1;
    else draws += 1;
  }

  const h2h: IHeadToHead = {
    team1: { id: base.team1.id, name: base.team1.name, logo: base.team1.logo },
    team2: { id: base.team2.id, name: base.team2.name, logo: base.team2.logo },
    wins1,
    wins2,
    draws,
    matches: h2hMatches,
  };

  return {
    ...base,
    bestOf: toBestOf(get(value, 'bestOf')),
    // Renumerado na ordem recebida: o log é exibido como "1., 2., 3." e um
    // `order` repetido na origem faria dois passos disputarem a mesma posição.
    veto: asArray(get(value, 'veto'), toVetoStep).map((step, index) => ({
      ...step,
      order: index + 1,
    })),
    maps: asArray(get(value, 'maps'), toMapResult),
    scoreboard1: asArray(get(value, 'scoreboard1'), toScoreboardRow),
    scoreboard2: asArray(get(value, 'scoreboard2'), toScoreboardRow),
    h2h,
  };
}
