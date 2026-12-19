import {
  BracketStatus,
  IBracketMatch,
  IBracketRound,
  IEventDetail,
  IEventTeam,
} from '../../../shared/models/event.model';
import { asArray, asId, asNumber, asOneOf, asString, get } from '../../../shared/utils/guards';
import { toTeamRef } from './common.adapter';

const STATUSES: readonly BracketStatus[] = ['done', 'live', 'scheduled'];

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

  return { id, label: asString(get(value, 'label'), id), matches };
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
    startDate: asString(get(value, 'startDate')),
    endDate: asString(get(value, 'endDate')),
    teams: asArray(get(value, 'teams'), toEventTeam),
    bracket: asArray(get(value, 'bracket'), toBracketRound),
  };
}
