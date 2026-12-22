import { playedMaps } from '../../features/schedule/data/maps.fixture';
import { EVENTS, MATCHES } from '../../features/schedule/data/schedule.fixture';
import { IMatch, ITeam } from '../../features/schedule/models/match.model';
import {
  BracketSection,
  BracketStatus,
  IBracketMatch,
  IBracketRound,
  IEventDetail,
  IEventLeader,
  IEventTeam,
  IStandingRow,
  SeriesOutcome,
} from '../../shared/models/event.model';
import { ITeamRef } from '../../shared/models/team.model';
import { ratingFrom } from './players.registry';
import { findTeamDetail } from './teams.fixture';

/**
 * Torneios. Dados fixos, mesma política dos outros fixtures.
 *
 * O `id` do evento é o nome do arquivo de logo, que já tem a forma segura
 * (`^[a-z0-9][a-z0-9-]*$`) exigida de qualquer coisa que vire segmento de URL.
 * Isso evita inventar um segundo identificador e mantê-lo em sincronia com o
 * primeiro.
 */

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;

/**
 * Datas relativas a agora, como em `schedule.fixture`: a chave precisa ter
 * confronto futuro de verdade para a aba Partidas ter o que contar
 * regressivamente, e data fixa no calendário vence sozinha.
 */
const from = (offset: number): string => {
  const date = new Date(Date.now() + offset);
  const pad = (value: number) => `${ value }`.padStart(2, '0');

  return `${ date.getFullYear() }-${ pad(date.getMonth() + 1) }-${ pad(date.getDate()) }` +
    `T${ pad(date.getHours()) }:${ pad(date.getMinutes()) }`;
};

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
  /** Deslocamento em relação a agora. Ausente = sem data marcada. */
  at?: number;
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
    date: entry.at === undefined ? '' : from(entry.at),
  };
}

function round(
  id: string,
  label: string,
  section: BracketSection,
  matches: IBracketMatch[]
): IBracketRound {
  return { id, label, section, matches };
}

/**
 * Chave dupla de 8, no estado em que um playoff real fica no meio da semana.
 *
 * O estado misto é o ponto: é ele que faz o Pick'em ter as quatro situações na
 * mesma tela — confronto fechado (palpite já valendo ponto), em andamento
 * (fechado para palpite), futuro com os dois lados conhecidos (aberto) e
 * futuro com vaga em aberto (que só aceita palpite quando os classificados
 * saírem). Mexer nos estados daqui muda o que a aba Pick'em demonstra.
 */
const CHAMPIONS_BRACKET: readonly IBracketRound[] = [
  round('upper-semifinals', 'Upper Semifinals', 'upper', [
    bracketMatch({
      id: 'us-1', a: LEV, b: G2, scoreA: 2, scoreB: 1, winner: LEV,
      matchId: 'lev-g2-champions', at: -30 * DAY,
    }),
    bracketMatch({ id: 'us-2', a: SEN, b: DRX, scoreA: 2, scoreB: 0, winner: SEN, at: -29 * DAY }),
  ]),
  round('upper-final', 'Upper Final', 'upper', [
    bracketMatch({
      id: 'uf-1', a: LEV, b: SEN, scoreA: 1, scoreB: 0, status: 'live',
      matchId: 'lev-sen-champions', at: -40 * 60_000,
    }),
  ]),
  round('lower-round-1', 'Lower Round 1', 'lower', [
    bracketMatch({ id: 'lr-1', a: G2, b: PRX, scoreA: 0, scoreB: 2, winner: PRX, at: -27 * DAY }),
    bracketMatch({ id: 'lr-2', a: DRX, b: TH, scoreA: 1, scoreB: 2, winner: TH, at: -26 * DAY }),
  ]),
  round('lower-final', 'Lower Final', 'lower', [
    // Os dois lados conhecidos e a série no futuro: é o único confronto aberto
    // para palpite hoje, e o que a aba Partidas usa para o contador regressivo.
    bracketMatch({ id: 'lf-1', a: PRX, b: TH, status: 'scheduled', at: 3 * HOUR + 20 * 60_000 }),
  ]),
  round('grand-final', 'Grand Final', 'final', [
    // As duas vagas em aberto: a decisão está desenhada desde o primeiro dia, e
    // é isso que permite ao Pick'em oferecer os vencedores das rodadas acima.
    bracketMatch({ id: 'gf-1', a: null, b: null, status: 'scheduled', at: 2 * DAY }),
  ]),
];

interface IStandingSeed {
  team: ITeamRef;
  position: number;
  previous: number | null;
  wins: number;
  losses: number;
  mapWins: number;
  mapLosses: number;
  roundDiff: number;
  form: SeriesOutcome[];
}

/**
 * Fase de grupos do Champions, escrita à mão.
 *
 * Derivar daqui não dá: a fase de grupos não está em `MATCHES` — a agenda
 * guarda as duas séries de playoff deste torneio, e nada mais. Escrever a
 * tabela é o que permite a coluna de variação existir de verdade, com posição
 * anterior por time, em vez de uma seta sorteada.
 *
 * Os quatro primeiros são a zona de classificação: é a faixa azul da tabela.
 */
const CHAMPIONS_STANDINGS: readonly IStandingSeed[] = [
  { team: LEV, position: 1, previous: 3, wins: 5, losses: 1, mapWins: 11, mapLosses: 4, roundDiff: 64, form: ['win', 'win', 'win', 'loss', 'win'] },
  { team: SEN, position: 2, previous: 1, wins: 5, losses: 1, mapWins: 10, mapLosses: 5, roundDiff: 41, form: ['win', 'loss', 'win', 'win', 'win'] },
  { team: PRX, position: 3, previous: 5, wins: 4, losses: 2, mapWins: 9, mapLosses: 6, roundDiff: 28, form: ['win', 'win', 'loss', 'win', 'loss'] },
  { team: TH, position: 4, previous: 4, wins: 4, losses: 2, mapWins: 9, mapLosses: 7, roundDiff: 12, form: ['win', 'loss', 'win', 'win', 'loss'] },
  { team: G2, position: 5, previous: 2, wins: 3, losses: 3, mapWins: 7, mapLosses: 8, roundDiff: -6, form: ['loss', 'win', 'loss', 'win', 'loss'] },
  { team: DRX, position: 6, previous: 6, wins: 2, losses: 4, mapWins: 6, mapLosses: 9, roundDiff: -19, form: ['loss', 'loss', 'win', 'loss', 'win'] },
  { team: EDG, position: 7, previous: 7, wins: 1, losses: 5, mapWins: 4, mapLosses: 11, roundDiff: -47, form: ['loss', 'loss', 'loss', 'win', 'loss'] },
  { team: FNC, position: 8, previous: 6, wins: 0, losses: 6, mapWins: 2, mapLosses: 12, roundDiff: -73, form: ['loss', 'loss', 'loss', 'loss', 'loss'] },
];

/** Quantos times a fase de grupos classifica — a faixa azul vai até aqui. */
const QUALIFYING_SPOTS = 4;

function standingRow(seed: IStandingSeed): IStandingRow {
  return {
    team: seed.team,
    position: seed.position,
    previousPosition: seed.previous,
    wins: seed.wins,
    losses: seed.losses,
    mapWins: seed.mapWins,
    mapLosses: seed.mapLosses,
    roundDiff: seed.roundDiff,
    form: seed.form,
    qualified: seed.position <= QUALIFYING_SPOTS,
  };
}

/** As partidas da agenda que pertencem a um torneio. */
function matchesOf(logo: string): IMatch[] {
  return MATCHES.filter((match) => match.event.logo === logo);
}

/**
 * Tabela derivada, para os torneios que não têm fase de grupos escrita.
 *
 * Sai das séries encerradas da agenda: vitórias, mapas e saldo de rounds — o
 * saldo vem de `playedMaps`, o mesmo cálculo que o Match Center mostra, para a
 * tabela não contradizer o placar por mapa da partida que a alimentou.
 *
 * `previousPosition` fica `null` de propósito: sem histórico de rodada, uma
 * seta de variação seria invenção. A tabela desenha "—" e não mente.
 */
function derivedStandings(logo: string): IStandingRow[] {
  interface ITally {
    team: ITeamRef;
    wins: number;
    losses: number;
    mapWins: number;
    mapLosses: number;
    roundDiff: number;
    form: SeriesOutcome[];
  }

  const table = new Map<string, ITally>();

  const tally = (side: ITeam): ITally => {
    const found = table.get(side.id);

    if (found !== undefined) return found;

    const fresh: ITally = {
      team: { id: side.id, name: side.name, logo: side.logo },
      wins: 0, losses: 0, mapWins: 0, mapLosses: 0, roundDiff: 0, form: [],
    };

    table.set(side.id, fresh);

    return fresh;
  };

  for (const match of matchesOf(logo)) {
    if (match.status !== 'finished') continue;

    const maps = playedMaps(match);
    const diff = maps.reduce((total, map) => total + (map.score1 - map.score2), 0);

    for (const [side, other, sign] of [
      [match.team1, match.team2, 1],
      [match.team2, match.team1, -1],
    ] as const) {
      const entry = tally(side);

      entry.mapWins += side.score;
      entry.mapLosses += other.score;
      entry.roundDiff += diff * sign;
      entry.form.unshift(side.winner ? 'win' : 'loss');
      if (side.winner) entry.wins += 1;
      else entry.losses += 1;
    }
  }

  return [...table.values()]
    .sort((a, b) => b.wins - a.wins || b.roundDiff - a.roundDiff)
    .map((entry, index) => ({
      team: entry.team,
      position: index + 1,
      previousPosition: null,
      wins: entry.wins,
      losses: entry.losses,
      mapWins: entry.mapWins,
      mapLosses: entry.mapLosses,
      roundDiff: entry.roundDiff,
      form: entry.form.slice(0, 5),
      qualified: index < QUALIFYING_SPOTS,
    }));
}

/**
 * Líderes do torneio, a partir das séries **dele** que estão na agenda.
 *
 * Média por jogador das partidas daquele evento, com o mesmo `ratingFrom` do
 * perfil e do scoreboard. Não é a linha de temporada do jogador: aqui a
 * pergunta é "quem está jogando bem **neste** torneio", e misturar as duas
 * faria a aba repetir o Weekly Ranking com outro título.
 */
function leadersOf(logo: string): IEventLeader[] {
  interface ITally {
    nickname: string;
    agent: string;
    agentAvatar: string;
    team: ITeamRef;
    acs: number;
    kd: number;
    series: number;
  }

  const table = new Map<string, ITally>();

  for (const match of matchesOf(logo)) {
    if (match.status === 'upcoming') continue;

    for (const side of [match.team1, match.team2]) {
      for (const player of side.roster) {
        const found = table.get(player.id);

        if (found === undefined) {
          table.set(player.id, {
            nickname: player.nickname,
            agent: player.agent,
            agentAvatar: player.agentAvatar,
            team: { id: side.id, name: side.name, logo: side.logo },
            acs: player.acs,
            kd: player.kd,
            series: 1,
          });
          continue;
        }

        found.acs += player.acs;
        found.kd += player.kd;
        found.series += 1;
      }
    }
  }

  return [...table.entries()]
    .map(([playerId, entry]) => {
      const acs = Math.round(entry.acs / entry.series);
      const kd = Number((entry.kd / entry.series).toFixed(2));

      return {
        playerId,
        nickname: entry.nickname,
        agent: entry.agent,
        agentAvatar: entry.agentAvatar,
        team: entry.team,
        rating: ratingFrom(acs, kd),
        acs,
        kd,
        series: entry.series,
      };
    })
    .sort((a, b) => b.rating - a.rating || b.acs - a.acs);
}

function eventTeam(team: ITeamRef, seed: number, placement: number | null): IEventTeam {
  return { ...team, seed, placement };
}

const CHAMPIONS: IEventDetail = {
  id: 'valorant-champions-2024',
  name: EVENTS[0].name,
  logo: EVENTS[0].logo,
  prizePool: 'US$ 2.250.000',
  location: 'Seul, Coreia do Sul',
  region: 'Internacional',
  format: 'Dupla eliminação · Bo3 (final Bo5)',
  // Relativas a agora, como as partidas: data fixa de calendário vence sozinha,
  // e o torneio que tem uma série **ao vivo** na agenda apareceria como
  // "Finalizado" na grade de Eventos.
  startDate: from(-30 * DAY),
  endDate: from(2 * DAY),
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
  standings: CHAMPIONS_STANDINGS.map(standingRow),
  leaders: leadersOf(EVENTS[0].logo),
};

/**
 * Cabeçalho dos demais torneios da agenda.
 *
 * Escrito à mão porque não há de onde derivar: premiação, sede e formato não
 * estão nas partidas. A versão anterior deixava os quatro campos em `—` e as
 * datas vazias, o que bastava enquanto o torneio só era alcançado por link —
 * na grade de Eventos isso vira três cards sem nada escrito e um filtro por
 * estado que não consegue classificar ninguém.
 *
 * As janelas são relativas a agora e **contêm** as partidas de cada evento na
 * agenda: Ascension abre depois de amanhã e é o `Em breve` da grade; os outros
 * dois estão em andamento.
 */
interface IEventInfo {
  prizePool: string;
  location: string;
  region: string;
  format: string;
  /** Deslocamentos em relação a agora, em milissegundos. */
  start: number;
  end: number;
}

const EVENT_INFO: Record<string, IEventInfo> = {
  'cbvl-premier-league': {
    prizePool: 'R$ 500.000',
    location: 'São Paulo, Brasil',
    region: 'Americas',
    format: 'Pontos corridos · Bo3',
    start: -45 * DAY,
    end: 10 * DAY,
  },
  'americas-ascension-2024': {
    prizePool: 'US$ 150.000',
    location: 'Los Angeles, EUA',
    region: 'Americas',
    format: 'Dupla eliminação · Bo3',
    start: 1 * DAY,
    end: 16 * DAY,
  },
  'game-changers-2024-brazil': {
    prizePool: 'R$ 300.000',
    location: 'Rio de Janeiro, Brasil',
    region: 'Americas',
    format: 'Grupos + playoffs · Bo3',
    start: -5 * DAY,
    end: 12 * DAY,
  },
};

/**
 * Os outros eventos da agenda existem como torneio, mas sem chave.
 *
 * A aba Chaveamento sabe desenhar "sem chave publicada" — e esse é o estado
 * mais comum num torneio de fase de grupos, não uma exceção. A tabela desses,
 * ao contrário, é derivada das próprias partidas da agenda.
 */
const OTHERS: readonly IEventDetail[] = EVENTS.slice(1).map((event) => {
  // `Object.hasOwn`, e não indexar com o guard `=== undefined`: propriedade
  // herdada **não** é `undefined`, então `logo: 'constructor'` devolvia uma
  // função do prototype, passava pelo guard e `from(info.start)` escrevia
  // `NaN-NaN-NaNTNaN:NaN` no calendário. Mesma política de `get()` e de
  // `agentAvatar()`, pelo mesmo motivo: o valor vem do dado.
  const info = Object.hasOwn(EVENT_INFO, event.logo) ? EVENT_INFO[event.logo] : undefined;

  return {
    id: event.logo,
    name: event.name,
    logo: event.logo,
    prizePool: info?.prizePool ?? '—',
    location: info?.location ?? '—',
    region: info?.region ?? '—',
    format: info?.format ?? '—',
    // Sem entrada na tabela a data continua vazia, e `eventStatus` cai em "em
    // andamento" — o único estado que não afirma nada sobre um calendário que
    // não existe.
    startDate: info === undefined ? '' : from(info.start),
    endDate: info === undefined ? '' : from(info.end),
    teams: [...new Set(
      matchesOf(event.logo).flatMap((match) => [match.team1.id, match.team2.id])
    )].map((id, index) => eventTeam(ref(id), index + 1, null)),
    bracket: [],
    standings: derivedStandings(event.logo),
    leaders: leadersOf(event.logo),
  };
});

/**
 * Um torneio **encerrado**, fora da agenda.
 *
 * Existe para a grade de Eventos ter o terceiro estado de verdade. Todos os
 * eventos de `EVENTS` têm partida ao vivo ou futura — são eles que alimentam a
 * agenda —, então nenhum pode ser dado como finalizado sem contradizer a lista
 * de partidas que o próprio torneio mostra na aba Matches.
 *
 * Sem partidas na agenda ele abre com a chave preenchida e sem líderes: é o
 * estado de arquivo, e é o que as abas Stats e Standings já sabem desenhar.
 * O logo é o do Champions de propósito — é a marca do circuito, e é o mesmo
 * que a prateleira de troféus usa para `Masters Madrid`.
 */
const MADRID: IEventDetail = {
  id: 'masters-madrid-2026',
  name: 'Masters Madrid 2026',
  logo: 'valorant-champions-2024',
  prizePool: 'US$ 1.000.000',
  location: 'Madri, Espanha',
  region: 'Internacional',
  format: 'Eliminação simples · Bo3 (final Bo5)',
  startDate: from(-150 * DAY),
  endDate: from(-140 * DAY),
  teams: [
    eventTeam(SEN, 1, 1),
    eventTeam(FNC, 2, 2),
    eventTeam(PRX, 3, 3),
    eventTeam(DRX, 4, 3),
  ],
  bracket: [
    round('madrid-semifinals', 'Semifinals', 'upper', [
      bracketMatch({ id: 'md-s1', a: SEN, b: PRX, scoreA: 2, scoreB: 1, winner: SEN, at: -145 * DAY }),
      bracketMatch({ id: 'md-s2', a: FNC, b: DRX, scoreA: 2, scoreB: 0, winner: FNC, at: -144 * DAY }),
    ]),
    round('madrid-final', 'Grand Final', 'final', [
      bracketMatch({ id: 'md-f1', a: SEN, b: FNC, scoreA: 3, scoreB: 1, winner: SEN, at: -142 * DAY }),
    ]),
  ],
  // Chave direta não tem fase de grupos para classificar, e a tabela já diz
  // isso — escrever uma inventaria uma fase que o torneio não teve.
  standings: [],
  leaders: [],
};

const BY_ID = new Map<string, IEventDetail>(
  [CHAMPIONS, ...OTHERS, MADRID].map((event) => [event.id, event])
);

export function findEventDetail(id: string): IEventDetail | null {
  return BY_ID.get(id) ?? null;
}

/**
 * A lista de torneios, na forma crua que um `GET /events` devolveria.
 *
 * Só o que uma lista mostra. Hoje sai do mesmo mapa do detalhe porque a origem
 * é um fixture; quando a API existir, são dois endpoints, e é o adapter que
 * continua igual dos dois lados.
 */
export function eventsPayload(): unknown {
  return [...BY_ID.values()].map((event) => ({
    id: event.id,
    name: event.name,
    logo: event.logo,
    region: event.region,
    startDate: event.startDate,
    endDate: event.endDate,
    prizePool: event.prizePool,
    location: event.location,
    // O número, e não a lista: é o que a grade escreve, e é a diferença entre
    // `GET /events` e um detalhe inteiro por card.
    teamCount: event.teams.length,
  }));
}
