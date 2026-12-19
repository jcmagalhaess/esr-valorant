import { EVENTS, MATCHES } from '../../features/schedule/data/schedule.fixture';
import {
  BracketStatus,
  IBracketMatch,
  IBracketRound,
  IEventDetail,
  IEventTeam,
} from '../../shared/models/event.model';
import { ITeamRef } from '../../shared/models/team.model';
import { findTeamDetail } from './teams.fixture';

/**
 * Torneios. Dados fixos, mesma política dos outros fixtures.
 *
 * O `id` do evento é o nome do arquivo de logo, que já tem a forma segura
 * (`^[a-z0-9][a-z0-9-]*$`) exigida de qualquer coisa que vire segmento de URL.
 * Isso evita inventar um segundo identificador e mantê-lo em sincronia com o
 * primeiro.
 */

function ref(id: string): ITeamRef {
  const team = findTeamDetail(id);

  // O time sempre existe: os ids saem das partidas, de onde o catálogo de
  // times também sai. O fallback cobre o dia em que alguém editar um dos dois
  // arquivos sem o outro, e aí o bracket mostra o id em vez de sumir.
  return team === null
    ? { id, name: id, logo: id }
    : { id: team.id, name: team.name, logo: team.logo };
}

const LEV = ref('leviatan');
const SEN = ref('sentinels');
const G2 = ref('g2-esports');
const PRX = ref('paper-rex');
const DRX = ref('drx');
const FNC = ref('fnatic');
const TH = ref('team-heretics');
const EDG = ref('edward-gaming');

interface IMatchSeed {
  id: string;
  a: ITeamRef | null;
  b: ITeamRef | null;
  scoreA?: number;
  scoreB?: number;
  winner?: ITeamRef;
  status?: BracketStatus;
  matchId?: string;
}

function bracketMatch(entry: IMatchSeed): IBracketMatch {
  return {
    id: entry.id,
    matchId: entry.matchId ?? null,
    teamA: entry.a,
    teamB: entry.b,
    scoreA: entry.scoreA ?? 0,
    scoreB: entry.scoreB ?? 0,
    winnerId: entry.winner?.id ?? null,
    status: entry.status ?? (entry.winner ? 'done' : 'scheduled'),
    date: '',
  };
}

/**
 * Chave de 8, com as quartas decididas e a semifinal pela metade.
 *
 * O estado misto é o ponto: é ele que faz o Pick'em ter as três situações na
 * mesma tela — confronto fechado (palpite já valendo ponto), confronto em
 * andamento (fechado para palpite) e confronto futuro com uma vaga em aberto
 * (que só aceita palpite depois que os dois lados existirem).
 */
const CHAMPIONS_BRACKET: readonly IBracketRound[] = [
  {
    id: 'quarterfinals',
    label: 'Quartas',
    matches: [
      bracketMatch({ id: 'qf-1', a: LEV, b: G2, scoreA: 2, scoreB: 1, winner: LEV, matchId: 'lev-g2-champions' }),
      bracketMatch({ id: 'qf-2', a: SEN, b: DRX, scoreA: 2, scoreB: 0, winner: SEN }),
      bracketMatch({ id: 'qf-3', a: PRX, b: EDG, scoreA: 2, scoreB: 1, winner: PRX }),
      bracketMatch({ id: 'qf-4', a: FNC, b: TH, scoreA: 1, scoreB: 2, winner: TH }),
    ],
  },
  {
    id: 'semifinals',
    label: 'Semifinais',
    matches: [
      bracketMatch({ id: 'sf-1', a: LEV, b: SEN, scoreA: 1, scoreB: 0, status: 'live', matchId: 'lev-sen-champions' }),
      bracketMatch({ id: 'sf-2', a: PRX, b: TH, status: 'scheduled' }),
    ],
  },
  {
    id: 'final',
    label: 'Final',
    // As duas vagas em aberto: a final está desenhada desde o primeiro dia, e
    // é isso que permite ao Pick'em oferecer os vencedores da semi.
    matches: [bracketMatch({ id: 'final-1', a: null, b: null, status: 'scheduled' })],
  },
];

function eventTeam(team: ITeamRef, seed: number, placement: number | null): IEventTeam {
  return { ...team, seed, placement };
}

const CHAMPIONS: IEventDetail = {
  id: 'valorant-champions-2024',
  name: EVENTS[0].name,
  logo: EVENTS[0].logo,
  prizePool: 'US$ 2.250.000',
  location: 'Seul, Coreia do Sul',
  startDate: '2026-08-01',
  endDate: '2026-08-25',
  teams: [
    eventTeam(LEV, 1, null),
    eventTeam(SEN, 2, null),
    eventTeam(PRX, 3, null),
    eventTeam(TH, 4, null),
    eventTeam(G2, 5, 5),
    eventTeam(DRX, 6, 5),
    eventTeam(EDG, 7, 5),
    eventTeam(FNC, 8, 5),
  ],
  bracket: CHAMPIONS_BRACKET,
};

/**
 * Os outros eventos da agenda existem como torneio, mas sem chave.
 *
 * A aba Chaveamento sabe desenhar "sem chave publicada" — e esse é o estado
 * mais comum num torneio de fase de grupos, não uma exceção.
 */
const OTHERS: readonly IEventDetail[] = EVENTS.slice(1).map((event) => ({
  id: event.logo,
  name: event.name,
  logo: event.logo,
  prizePool: '—',
  location: '—',
  startDate: '',
  endDate: '',
  teams: [...new Set(
    MATCHES.filter((match) => match.event.logo === event.logo)
      .flatMap((match) => [match.team1.id, match.team2.id])
  )].map((id, index) => eventTeam(ref(id), index + 1, null)),
  bracket: [],
}));

const BY_ID = new Map<string, IEventDetail>(
  [CHAMPIONS, ...OTHERS].map((event) => [event.id, event])
);

export function findEventDetail(id: string): IEventDetail | null {
  return BY_ID.get(id) ?? null;
}
