import { IEvent, IMatch } from '../models/match.model';

// Dados fixos: ainda não há API por trás da agenda. Os logos ficam em
// `public/assets/img` em vez de apontarem para o CDN do VLR, que era de onde
// a branch original os puxava.

export const EVENTS: IEvent[] = [
  { name: 'Valorant Champions 2024', logo: 'valorant-champions-2024' },
  { name: 'CBVL: Premier League', logo: 'cbvl-premier-league' },
  { name: 'Champions Tour 2024 Americas: Ascension', logo: 'americas-ascension-2024' },
  { name: 'Game Changers 2024 Brazil: Series 2', logo: 'game-changers-2024-brazil' },
];

const CHAMPIONS = EVENTS[0];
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

export const MATCHES: IMatch[] = [
  {
    date: from(-30 * DAY),
    status: 'finished',
    event: CHAMPIONS,
    team1: { name: 'LEVIATÁN', logo: 'leviatan', score: 2, winner: true },
    team2: { name: 'G2 Esports', logo: 'g2-esports', score: 0, winner: false },
  },
  {
    date: from(-40 * 60_000),
    status: 'live',
    event: CHAMPIONS,
    team1: { name: 'LEVIATÁN', logo: 'leviatan', score: 1, winner: false },
    team2: { name: 'Sentinels', logo: 'sentinels', score: 0, winner: false },
  },
  {
    date: from(45 * 60_000),
    status: 'upcoming',
    event: GAME_CHANGERS,
    team1: { name: 'LOUD GC', logo: 'loud-gc', score: 0, winner: false },
    team2: { name: 'MIBR GC', logo: 'mibr-gc', score: 0, winner: false },
  },
  {
    date: from(6 * HOUR),
    status: 'upcoming',
    event: GAME_CHANGERS,
    team1: { name: 'Team Liquid Brazil', logo: 'team-liquid-brazil', score: 0, winner: false },
    team2: { name: 'MIBR GC', logo: 'mibr-gc', score: 0, winner: false },
  },
  {
    date: from(3 * DAY + 4 * HOUR),
    status: 'upcoming',
    event: GAME_CHANGERS,
    team1: { name: 'Team Liquid Brazil', logo: 'team-liquid-brazil', score: 0, winner: false },
    team2: { name: 'TBS GC', logo: 'tbs-gc', score: 0, winner: false },
  },
];

export const LIVE_MATCH = MATCHES.find((match) => match.status === 'live') ?? null;

export const REGIONS = [
  { name: 'South America' },
  { name: 'North America' },
  { name: 'Asia' },
  { name: 'Europe' },
];
