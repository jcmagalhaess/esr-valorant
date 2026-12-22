import { IEvent, IMatch, IMatchPlayer, ITeam, MatchRegion, MatchStatus } from '../models/match.model';
import { currentMapOf } from './maps.fixture';

// Dados fixos: ainda não há API por trás da agenda. Os logos ficam em
// `public/assets/img` em vez de apontarem para o CDN do VLR, que era de onde
// a branch original os puxava.
//
// Nem todo time daqui tem logo em `public/assets/img/teams` — os de EMEA,
// Pacific e CN não têm. É de propósito: o fallback de iniciais do `val-avatar`
// precisa de caso real na tela, e sem partidas fora das Americas o filtro por
// região não teria o que filtrar.

export const EVENTS: IEvent[] = [
  { name: 'Valorant Champions 2024', logo: 'valorant-champions-2024' },
  { name: 'CBVL: Premier League', logo: 'cbvl-premier-league' },
  { name: 'Champions Tour 2024 Americas: Ascension', logo: 'americas-ascension-2024' },
  { name: 'Game Changers 2024 Brazil: Series 2', logo: 'game-changers-2024-brazil' },
];

const CHAMPIONS = EVENTS[0];
const PREMIER = EVENTS[1];
const ASCENSION = EVENTS[2];
const GAME_CHANGERS = EVENTS[3];

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;

/**
 * Datas relativas a agora, e não fixas no calendário.
 *
 * O fixture original tinha datas de 2024: todas já venceram, e a contagem
 * regressiva das partidas futuras aparecia zerada. Relativas, a tela continua
 * demonstrando o countdown sem alguém ter que editar este arquivo.
 */
const from = (offset: number): string => {
  const date = new Date(Date.now() + offset);
  const pad = (value: number) => `${ value }`.padStart(2, '0');

  return `${ date.getFullYear() }-${ pad(date.getMonth() + 1) }-${ pad(date.getDate()) }` +
    `T${ pad(date.getHours()) }:${ pad(date.getMinutes()) }`;
};

/** Tupla em vez de objeto: cinquenta jogadores escritos por extenso viram ruído. */
type RosterEntry = [nickname: string, agent: string, kd: number, acs: number];

const roster = (...entries: RosterEntry[]): IMatchPlayer[] =>
  entries.map(([nickname, agent, kd, acs]) => ({
    id: nickname.toLowerCase(),
    nickname,
    agent,
    // O nome em minúsculas é a chave do retrato. Agente fora da tabela de
    // `agentAvatar` devolve string vazia e cai nas iniciais, que é o
    // comportamento desejado — e não uma URL torta num `[src]`.
    agentAvatar: agent.toLowerCase(),
    kd,
    acs,
  }));

const team = (
  id: string,
  name: string,
  score: number,
  winner: boolean,
  lineup: IMatchPlayer[]
): ITeam => ({ id, name, logo: id, score, winner, roster: lineup });

/**
 * A partida, com o mapa atual **derivado** do próprio placar.
 *
 * `currentMap` sai de `currentMapOf`, a mesma derivação que o Match Center
 * usa para listar os mapas — escrevê-lo à mão aqui faria o card fechado dizer
 * `Bind • 11-9` enquanto o Match Center da mesma partida abre em Ascent.
 */
const match = (
  id: string,
  offset: number,
  status: MatchStatus,
  region: MatchRegion,
  event: IEvent,
  team1: ITeam,
  team2: ITeam,
  bestOf = 3
): IMatch => {
  const base: IMatch = {
    id,
    date: from(offset),
    status,
    region,
    event,
    bestOf,
    currentMap: null,
    team1,
    team2,
  };

  return { ...base, currentMap: currentMapOf(base) };
};

export const MATCHES: IMatch[] = [
  match(
    'lev-g2-champions',
    -30 * DAY,
    'finished',
    'americas',
    CHAMPIONS,
    team('leviatan', 'LEVIATÁN', 2, true, roster(
      ['aspas', 'Jett', 1.42, 267],
      ['Mazino', 'Omen', 1.18, 212],
      ['tex', 'Sova', 1.05, 198],
      ['kiNgg', 'Skye', 0.98, 176],
      ['C0M', 'Killjoy', 1.11, 189]
    )),
    team('g2-esports', 'G2 Esports', 0, false, roster(
      ['Demon1', 'Jett', 1.27, 249],
      ['leaf', 'Sova', 1.02, 201],
      ['trent', 'Omen', 0.91, 167],
      ['valyn', 'Breach', 0.84, 158],
      ['JonahP', 'Raze', 0.95, 181]
    ))
  ),
  match(
    'lev-sen-champions',
    -40 * 60_000,
    'live',
    'americas',
    CHAMPIONS,
    team('leviatan', 'LEVIATÁN', 1, false, roster(
      ['aspas', 'Jett', 1.31, 258],
      ['Mazino', 'Omen', 1.09, 205],
      ['tex', 'Sova', 1.00, 193],
      ['kiNgg', 'Skye', 0.94, 171],
      ['C0M', 'Killjoy', 1.07, 184]
    )),
    team('sentinels', 'Sentinels', 0, false, roster(
      ['zekken', 'Raze', 1.30, 254],
      ['TenZ', 'Jett', 1.12, 221],
      ['johnqt', 'Omen', 0.97, 179],
      ['Sacy', 'Sova', 1.03, 196],
      ['Zellsis', 'Killjoy', 0.89, 163]
    ))
  ),
  match(
    'loud-mibr-gc',
    2 * HOUR + 15 * 60_000,
    'upcoming',
    'americas',
    GAME_CHANGERS,
    team('loud-gc', 'LOUD GC', 0, false, roster(
      ['Cauanzin', 'Killjoy', 1.18, 232],
      ['Bstrdd', 'Jett', 1.09, 214],
      ['Nuvem', 'Omen', 0.96, 178],
      ['Lucia', 'Sage', 0.92, 169],
      ['Drufinho', 'Sova', 1.01, 191]
    )),
    team('mibr-gc', 'MIBR GC', 0, false, roster(
      ['Heat', 'Omen', 1.11, 221],
      ['Bizerra', 'Raze', 1.04, 203],
      ['Lulu', 'Viper', 0.98, 184],
      ['Kaahzinha', 'Cypher', 0.90, 166],
      ['Nix', 'Neon', 1.07, 209]
    ))
  ),
  match(
    'fnc-th-emea',
    26 * HOUR,
    'upcoming',
    'emea',
    PREMIER,
    team('fnatic', 'FNATIC', 0, false, roster(
      ['Derke', 'Jett', 1.24, 243],
      ['Alfajer', 'Killjoy', 1.19, 228],
      ['Boaster', 'Breach', 0.81, 149],
      ['Chronicle', 'Fade', 1.06, 199],
      ['Leo', 'Sova', 1.13, 217]
    )),
    team('team-heretics', 'Team Heretics', 0, false, roster(
      ['Wo0t', 'Jett', 1.15, 226],
      ['MiniBoo', 'Skye', 1.02, 194],
      ['benjyfishy', 'Omen', 1.08, 207],
      ['RieNs', 'Viper', 0.93, 172],
      ['paTiTek', 'Cypher', 0.88, 161]
    ))
  ),
  match(
    'prx-drx-pacific',
    50 * HOUR,
    'upcoming',
    'pacific',
    ASCENSION,
    team('paper-rex', 'Paper Rex', 0, false, roster(
      ['f0rsakeN', 'Raze', 1.26, 247],
      ['something', 'Jett', 1.21, 238],
      ['Jinggg', 'Neon', 1.14, 220],
      ['d4v41', 'Viper', 0.95, 177],
      ['mindfreak', 'Breach', 0.86, 155]
    )),
    team('drx', 'DRX', 0, false, roster(
      ['BuZz', 'Raze', 1.17, 229],
      ['MaKo', 'Omen', 0.99, 182],
      ['Rb', 'Sova', 1.05, 198],
      ['Foxy9', 'Jett', 1.10, 213],
      ['Zest', 'Killjoy', 0.94, 174]
    ))
  ),
  match(
    'edg-blg-cn',
    -3 * DAY,
    'finished',
    'cn',
    PREMIER,
    team('edward-gaming', 'EDward Gaming', 2, true, roster(
      ['ZmjjKK', 'Jett', 1.33, 261],
      ['CHICHOO', 'Viper', 1.04, 196],
      ['nobody', 'Omen', 0.97, 180],
      ['Smoggy', 'Skye', 1.08, 206],
      ['Haodong', 'Killjoy', 0.92, 170]
    )),
    team('bilibili-gaming', 'Bilibili Gaming', 1, false, roster(
      ['Whzy', 'Raze', 1.12, 218],
      ['Autumn', 'Sova', 1.01, 190],
      ['Lysoar', 'Omen', 0.96, 176],
      ['Rin', 'Viper', 0.89, 162],
      ['GRU', 'Breach', 0.84, 153]
    ))
  ),
  match(
    'tl-tbs-gc',
    3 * DAY + 4 * HOUR,
    'upcoming',
    'americas',
    GAME_CHANGERS,
    team('team-liquid-brazil', 'Team Liquid Brazil', 0, false, roster(
      ['Agustina', 'Jett', 1.07, 208],
      ['Bstrdd', 'Raze', 1.02, 197],
      ['Mila', 'Omen', 0.95, 175],
      ['Sofia', 'Sage', 0.90, 164],
      ['Luana', 'Sova', 1.00, 188]
    )),
    team('tbs-gc', 'TBS GC', 0, false, roster(
      ['Karmen', 'Viper', 1.03, 199],
      ['Yuki', 'Neon', 0.98, 183],
      ['Paula', 'Killjoy', 0.91, 168],
      ['Rafa', 'Cypher', 0.87, 159],
      ['Bia', 'Breach', 0.94, 173]
    ))
  ),
];

export const LIVE_MATCH = MATCHES.find((item) => item.status === 'live') ?? null;

/**
 * Regiões do menu lateral antigo (`schedule-menu-region`), que não é mais
 * renderizado. O filtro de região em uso é `REGION_FILTERS`, no modelo.
 */
export const REGIONS = [
  { name: 'South America' },
  { name: 'North America' },
  { name: 'Asia' },
  { name: 'Europe' },
];
