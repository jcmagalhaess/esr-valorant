import {
  BracketSection,
  BracketStatus,
  IBracketMatch,
  IBracketRound,
  IEventDetail,
  IEventLeader,
  IEventSummary,
  IEventTeam,
  IStandingRow,
  SeriesOutcome,
} from '../../../shared/models/event.model';
import {
  asArray,
  asId,
  asNumber,
  asOneOf,
  asString,
  clamp,
  get,
} from '../../../shared/utils/guards';
import { toRank, toTeamRef } from './common.adapter';

const STATUSES: readonly BracketStatus[] = ['done', 'live', 'scheduled'];

const SECTIONS: readonly BracketSection[] = ['upper', 'lower', 'final'];

const OUTCOMES: readonly SeriesOutcome[] = ['win', 'loss'];

/** Cinco badges é o que a coluna de forma comporta sem virar uma segunda tabela. */
const FORM_LENGTH = 5;

/** Tetos físicos, não de escala: acima disso é dado corrompido, não um torneio longo. */
const MAX_SERIES = 999;
const MAX_ROUND_DIFF = 9999;

function toEventTeam(value: unknown): IEventTeam | null {
  const ref = toTeamRef(value);

  if (ref === null) return null;

  const placement = get(value, 'placement');

  return {
    ...ref,
    seed: Math.max(Math.trunc(asNumber(get(value, 'seed'))), 0),
    // Colocação só existe para quem já caiu. `null` é "ainda vivo", e tratar
    // ausência como `0` escreveria "0º lugar" ao lado de todo time em jogo.
    placement:
      typeof placement === 'number' && Number.isFinite(placement)
        ? Math.max(Math.trunc(placement), 1)
        : null,
  };
}

function toBracketMatch(value: unknown): IBracketMatch | null {
  const id = asId(get(value, 'id'));

  // Sem `id` não há como guardar palpite para este confronto — ele é a chave
  // do Pick'em.
  if (id === null) return null;

  const teamA = toTeamRef(get(value, 'teamA'));
  const teamB = toTeamRef(get(value, 'teamB'));
  const winnerId = asId(get(value, 'winnerId'));
  const status = asOneOf(get(value, 'status'), STATUSES, 'scheduled');

  // Vencedor que não é nenhum dos dois lados é dado inconsistente, e aceitá-lo
  // faria o Pick'em pontuar contra um time que não jogou. Vira "sem vencedor",
  // que a tela já sabe desenhar.
  const winner = winnerId !== null && (teamA?.id === winnerId || teamB?.id === winnerId)
    ? winnerId
    : null;

  return {
    id,
    matchId: asId(get(value, 'matchId')),
    teamA,
    teamB,
    scoreA: Math.max(Math.trunc(asNumber(get(value, 'scoreA'))), 0),
    scoreB: Math.max(Math.trunc(asNumber(get(value, 'scoreB'))), 0),
    winnerId: winner,
    // Um confronto decidido não pode continuar "agendado": seria uma casa
    // aberta para palpite com o resultado já na tela.
    status: winner !== null ? 'done' : status,
    date: asString(get(value, 'date')),
  };
}

function toBracketRound(value: unknown): IBracketRound | null {
  const id = asId(get(value, 'id'));

  if (id === null) return null;

  const matches = asArray(get(value, 'matches'), toBracketMatch);

  // Rodada sem confronto não desenha nada e deixaria uma coluna vazia no meio
  // da chave.
  if (matches.length === 0) return null;

  return {
    id,
    label: asString(get(value, 'label'), id),
    // Seção desconhecida cai na chave superior, que é onde uma eliminação
    // simples desenha tudo — e não numa quarta coluna fantasma.
    section: asOneOf(get(value, 'section'), SECTIONS, 'upper'),
    matches,
  };
}

/** Série inteira, não percentual: `V-D`, mapas e séries contadas. */
function toSeriesCount(value: unknown): number {
  return clamp(Math.trunc(asNumber(value)), 0, MAX_SERIES);
}

function toStandingRow(value: unknown): IStandingRow | null {
  const team = toTeamRef(get(value, 'team'));

  // Sem time a linha não tem sujeito: nem nome para mostrar, nem perfil para
  // abrir no clique.
  if (team === null) return null;

  const previous = get(value, 'previousPosition');

  return {
    team,
    position: toRank(get(value, 'position')),
    // Ausente **é** "entrou agora", e não "manteve": tratar como zero faria a
    // tabela desenhar `▲ +N` gigante para todo time na primeira rodada.
    previousPosition:
      typeof previous === 'number' && Number.isFinite(previous)
        ? Math.max(Math.trunc(previous), 1)
        : null,
    wins: toSeriesCount(get(value, 'wins')),
    losses: toSeriesCount(get(value, 'losses')),
    mapWins: toSeriesCount(get(value, 'mapWins')),
    mapLosses: toSeriesCount(get(value, 'mapLosses')),
    // O saldo é o único número da linha que pode ser negativo, e o sinal é a
    // informação: `clamp` em zero viraria todo time ruim num time equilibrado.
    roundDiff: clamp(Math.trunc(asNumber(get(value, 'roundDiff'))), -MAX_ROUND_DIFF, MAX_ROUND_DIFF),
    form: asArray(get(value, 'form'), (entry) =>
      typeof entry === 'string' && (OUTCOMES as readonly string[]).includes(entry)
        ? (entry as SeriesOutcome)
        : null
    ).slice(0, FORM_LENGTH),
    qualified: get(value, 'qualified') === true,
  };
}

function toEventLeader(value: unknown): IEventLeader | null {
  const playerId = asId(get(value, 'playerId'));
  const nickname = asString(get(value, 'nickname'));
  const team = toTeamRef(get(value, 'team'));

  if (playerId === null || nickname === '' || team === null) return null;

  return {
    playerId,
    nickname,
    agent: asString(get(value, 'agent'), '—'),
    agentAvatar: asId(get(value, 'agentAvatar')) ?? '',
    team,
    rating: clamp(asNumber(get(value, 'rating')), 0, 3),
    acs: clamp(Math.round(asNumber(get(value, 'acs'))), 0, 600),
    kd: clamp(asNumber(get(value, 'kd')), 0, 10),
    series: toSeriesCount(get(value, 'series')),
  };
}

/** A linha de uma lista de torneios. Mesmo mínimo do detalhe: sem `id` e nome não há link. */
export function toEventSummary(value: unknown): IEventSummary | null {
  const id = asId(get(value, 'id'));
  const name = asString(get(value, 'name'));

  if (id === null || name === '') return null;

  return {
    id,
    name,
    logo: asId(get(value, 'logo')) ?? '',
    region: asString(get(value, 'region'), '—'),
    startDate: asString(get(value, 'startDate')),
    endDate: asString(get(value, 'endDate')),
    prizePool: asString(get(value, 'prizePool'), '—'),
    location: asString(get(value, 'location'), '—'),
    // Mesmo teto dos outros contadores de torneio: acima disso não é um evento
    // grande, é dado corrompido — e `−8 equipes` num card é pior que `0`.
    teamCount: clamp(Math.trunc(asNumber(get(value, 'teamCount'))), 0, MAX_SERIES),
  };
}

export function toEventSummaries(value: unknown): IEventSummary[] {
  return asArray(value, toEventSummary);
}

export function toEventDetail(value: unknown): IEventDetail | null {
  const id = asId(get(value, 'id'));
  const name = asString(get(value, 'name'));

  if (id === null || name === '') return null;

  return {
    id,
    name,
    logo: asId(get(value, 'logo')) ?? '',
    prizePool: asString(get(value, 'prizePool'), '—'),
    location: asString(get(value, 'location'), '—'),
    region: asString(get(value, 'region'), '—'),
    format: asString(get(value, 'format'), '—'),
    startDate: asString(get(value, 'startDate')),
    endDate: asString(get(value, 'endDate')),
    teams: asArray(get(value, 'teams'), toEventTeam),
    bracket: asArray(get(value, 'bracket'), toBracketRound),
    // Ordenado **aqui**, e não na tela: depender da ordem em que a origem
    // mandou faria a tabela abrir com o lanterna no topo no dia em que a API
    // mudasse de humor. Empate de posição desempata pelo saldo, como no VLR.
    standings: asArray(get(value, 'standings'), toStandingRow)
      .sort((a, b) => a.position - b.position || b.roundDiff - a.roundDiff),
    leaders: asArray(get(value, 'leaders'), toEventLeader)
      .sort((a, b) => b.rating - a.rating || b.acs - a.acs),
  };
}
