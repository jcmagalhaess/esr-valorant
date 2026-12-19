import { MATCHES } from '../../features/schedule/data/schedule.fixture';
import { IMatchPlayer, ITeam } from '../../features/schedule/models/match.model';
import { ICareerEntry, IPlayerDetail, IPlayerRecentMatch } from '../../shared/models/player.model';
import { IPlayerStats } from '../../shared/models/stats.model';
import { ITeamRef } from '../../shared/models/team.model';
import { ITrophy } from '../../shared/models/trophy.model';
import { clamp } from '../../shared/utils/guards';

/**
 * Perfis de jogador. Dados fixos — ainda não há API.
 *
 * Dois níveis de propósito. Os jogadores em destaque têm perfil escrito à mão,
 * com troféus e carreira reais. Os outros cinquenta e poucos que aparecem nas
 * composições da agenda são **derivados** do `acs` e do `kd` que já estão lá,
 * por `synthesize()` logo abaixo.
 *
 * Derivar em vez de escrever à mão não é preguiça: é o que mantém todo nome de
 * roster clicável. Um perfil que abre vazio para quarenta dos cinquenta
 * jogadores não demonstra a tela, demonstra o buraco. E derivar é melhor que
 * zerar — zero é um valor, e um perfil com ADR 0 mente.
 *
 * A síntese vive **nesta camada** de propósito. Quando o endpoint existir, este
 * arquivo some inteiro e o adapter continua de pé; nada em `synthesize()`
 * atravessa para o domínio.
 */

const ref = (id: string, name: string): ITeamRef => ({ id, name, logo: id });

const LEV = ref('leviatan', 'LEVIATÁN');
const SEN = ref('sentinels', 'Sentinels');
const LOUD = ref('loud-gc', 'LOUD GC');
const FNC = ref('fnatic', 'FNATIC');
const PRX = ref('paper-rex', 'Paper Rex');
const G2 = ref('g2-esports', 'G2 Esports');
const DRX = ref('drx', 'DRX');

const trophy = (id: string, event: string, year: number, kind: ITrophy['kind'], logo: string): ITrophy =>
  ({ id, event, year, kind, logo });

const CHAMPIONS_24 = 'valorant-champions-2024';

/**
 * Perfis escritos à mão, para os nomes que a tela coloca em destaque.
 *
 * `recent` aponta para `matchId` que existe em `MATCHES`: é o que faz o clique
 * em Partidas Recentes chegar ao Match Center em vez de a um id morto.
 */
const FEATURED: readonly IPlayerDetail[] = [
  {
    id: 'aspas',
    nickname: 'aspas',
    realName: 'Erick Santos',
    country: 'Brasil',
    region: 'Americas',
    agent: 'Jett',
    agentAvatar: 'jett',
    age: 22,
    team: LEV,
    stats: { rating: 1.21, dpr: 0.61, kast: 73, impact: 1.34, adr: 162, kpr: 0.88 },
    trophies: [
      trophy('aspas-champions-2022', 'Valorant Champions', 2022, 'champion', CHAMPIONS_24),
      trophy('aspas-champions-mvp-2022', 'Valorant Champions', 2022, 'mvp', CHAMPIONS_24),
      trophy('aspas-americas-2024', 'Champions Tour Americas', 2024, 'runner-up', 'americas-ascension-2024'),
    ],
    recent: [
      { matchId: 'lev-g2-champions', date: '', opponent: G2, result: 'win', score: '2-1', map: 'Ascent', rating: 1.38 },
      { matchId: 'lev-sen-champions', date: '', opponent: SEN, result: 'win', score: '1-0', map: 'Haven', rating: 1.19 },
    ],
    career: [
      { team: ref('loud', 'LOUD'), from: 2021, to: 2023, role: 'Duelista' },
      { team: LEV, from: 2023, to: null, role: 'Duelista' },
    ],
  },
  {
    id: 'tenz',
    nickname: 'TenZ',
    realName: 'Tyson Ngo',
    country: 'Canadá',
    region: 'Americas',
    agent: 'Jett',
    agentAvatar: 'jett',
    age: 24,
    team: SEN,
    stats: { rating: 1.12, dpr: 0.66, kast: 71, impact: 1.21, adr: 151, kpr: 0.82 },
    trophies: [
      trophy('tenz-masters-2021', 'Masters Reykjavík', 2021, 'champion', CHAMPIONS_24),
      trophy('tenz-madrid-2024', 'Masters Madrid', 2024, 'champion', CHAMPIONS_24),
    ],
    recent: [
      { matchId: 'lev-sen-champions', date: '', opponent: LEV, result: 'loss', score: '0-1', map: 'Haven', rating: 0.94 },
    ],
    career: [
      { team: ref('cloud9', 'Cloud9'), from: 2020, to: 2021, role: 'Duelista' },
      { team: SEN, from: 2021, to: null, role: 'Duelista' },
    ],
  },
  {
    id: 'derke',
    nickname: 'Derke',
    realName: 'Nikita Sirmitev',
    country: 'Finlândia',
    region: 'EMEA',
    agent: 'Jett',
    agentAvatar: 'jett',
    age: 23,
    team: FNC,
    stats: { rating: 1.18, dpr: 0.63, kast: 72, impact: 1.3, adr: 158, kpr: 0.86 },
    trophies: [
      trophy('derke-lock-in-2023', 'LOCK//IN São Paulo', 2023, 'champion', CHAMPIONS_24),
      trophy('derke-tokyo-2023', 'Masters Tokyo', 2023, 'champion', CHAMPIONS_24),
    ],
    recent: [
      { matchId: 'fnc-th-emea', date: '', opponent: ref('team-heretics', 'Team Heretics'), result: 'win', score: '2-0', map: 'Lotus', rating: 1.27 },
    ],
    career: [{ team: FNC, from: 2021, to: null, role: 'Duelista' }],
  },
  {
    id: 'f0rsaken',
    nickname: 'f0rsakeN',
    realName: 'Jason Susanto',
    country: 'Indonésia',
    region: 'Pacific',
    agent: 'Raze',
    agentAvatar: 'raze',
    age: 22,
    team: PRX,
    stats: { rating: 1.15, dpr: 0.64, kast: 74, impact: 1.25, adr: 155, kpr: 0.83 },
    trophies: [
      trophy('forsaken-champions-2024', 'Valorant Champions', 2024, 'runner-up', CHAMPIONS_24),
      trophy('forsaken-pacific-2024', 'Champions Tour Pacific', 2024, 'champion', CHAMPIONS_24),
    ],
    recent: [
      { matchId: 'prx-drx-pacific', date: '', opponent: DRX, result: 'win', score: '2-1', map: 'Sunset', rating: 1.22 },
    ],
    career: [{ team: PRX, from: 2020, to: null, role: 'Flex' }],
  },
  {
    id: 'cauanzin',
    nickname: 'Cauanzin',
    realName: 'Cauan Pereira',
    country: 'Brasil',
    region: 'Americas',
    agent: 'Killjoy',
    agentAvatar: 'killjoy',
    age: 20,
    team: LOUD,
    stats: { rating: 1.08, dpr: 0.67, kast: 73, impact: 1.09, adr: 141, kpr: 0.76 },
    trophies: [
      trophy('cauanzin-gc-2024', 'Game Changers Brazil', 2024, 'champion', 'game-changers-2024-brazil'),
    ],
    recent: [
      { matchId: 'loud-mibr-gc', date: '', opponent: ref('mibr-gc', 'MIBR GC'), result: 'win', score: '2-0', map: 'Split', rating: 1.16 },
    ],
    career: [{ team: LOUD, from: 2022, to: null, role: 'Sentinela' }],
  },
];

/**
 * Funções, por agente.
 *
 * O fixture conhece o agente mais jogado, e a função sai dele — é a mesma
 * dedução que um leitor faz ao ver "Jett" ao lado de um nome. Agente fora do
 * mapa cai em "Flex", que é honesto: não sabemos.
 */
const ROLE_BY_AGENT: Record<string, string> = {
  Jett: 'Duelista',
  Raze: 'Duelista',
  Neon: 'Duelista',
  Omen: 'Controlador',
  Viper: 'Controlador',
  Astra: 'Controlador',
  Killjoy: 'Sentinela',
  Cypher: 'Sentinela',
  Sage: 'Sentinela',
  Sova: 'Iniciador',
  Skye: 'Iniciador',
  Breach: 'Iniciador',
  Fade: 'Iniciador',
};

export function roleForAgent(agent: string): string {
  return ROLE_BY_AGENT[agent] ?? 'Flex';
}

/**
 * Estatísticas derivadas do que a agenda já sabe.
 *
 * ACS e K/D estão no fixture de partidas; o resto sai deles por relações que
 * valem de verdade no jogo — ADR gira em torno de metade do ACS, e DPR é KPR
 * dividido por K/D, que é a própria definição de K/D. Não é modelo
 * estatístico, é aritmética suficiente para a tela não mostrar número
 * impossível nem dois jogadores idênticos.
 *
 * Determinístico de propósito: sem `Math.random()`, o mesmo jogador abre com
 * os mesmos números em todo reload, e um teste que asserte sobre eles não fica
 * instável.
 */
function synthesize(player: IMatchPlayer): IPlayerStats {
  const kpr = clamp(0.5 + (player.acs - 180) / 450, 0.4, 1.05);
  const kd = Math.max(player.kd, 0.4);

  return {
    rating: clamp(0.6 + (player.acs - 150) / 420 + (kd - 1) * 0.28, 0.5, 1.8),
    dpr: clamp(kpr / kd, 0.4, 1),
    kast: clamp(Math.round(62 + (kd - 1) * 22), 50, 88),
    impact: clamp(0.65 + (player.acs - 160) / 380, 0.4, 1.9),
    adr: clamp(Math.round(player.acs * 0.56), 60, 220),
    kpr,
  };
}

/** Todo lado de toda partida, para achar jogador e montar "recentes". */
const SIDES: readonly { side: ITeam; matchId: string; opponent: ITeam; won: boolean }[] =
  MATCHES.flatMap((match) => [
    { side: match.team1, matchId: match.id, opponent: match.team2, won: match.team1.winner },
    { side: match.team2, matchId: match.id, opponent: match.team1, won: match.team2.winner },
  ]);

function derive(id: string): IPlayerDetail | null {
  const found = SIDES.flatMap((entry) =>
    entry.side.roster
      .filter((player) => player.id === id)
      .map((player) => ({ ...entry, player }))
  );

  const last = found[found.length - 1];

  if (last === undefined) return null;

  const team = ref(last.side.id, last.side.name);

  const recent: IPlayerRecentMatch[] = found
    .slice(-5)
    .reverse()
    .map((entry) => ({
      matchId: entry.matchId,
      date: '',
      opponent: ref(entry.opponent.id, entry.opponent.name),
      result: entry.won ? 'win' : 'loss',
      score: `${ entry.side.score }-${ entry.opponent.score }`,
      map: '—',
      rating: Number((entry.player.kd * 1.02).toFixed(2)),
    }));

  // Uma passagem só: o fixture não tem histórico, e inventar times por onde a
  // pessoa passou seria escrever ficção sobre gente real.
  const career: ICareerEntry[] = [
    { team, from: 2024, to: null, role: roleForAgent(last.player.agent) },
  ];

  return {
    id: last.player.id,
    nickname: last.player.nickname,
    realName: '',
    country: '',
    region: '',
    agent: last.player.agent,
    agentAvatar: last.player.agentAvatar,
    age: 0,
    team,
    stats: synthesize(last.player),
    // Sem troféu inventado: a prateleira some para quem não tem, que é o
    // estado vazio que a tela precisa saber desenhar.
    trophies: [],
    recent,
    career,
  };
}

const BY_ID = new Map<string, IPlayerDetail>(
  FEATURED.map((player) => [player.id, player])
);

export function findPlayerDetail(id: string): IPlayerDetail | null {
  return BY_ID.get(id) ?? derive(id);
}

export const FEATURED_PLAYER_IDS: readonly string[] = FEATURED.map((player) => player.id);
