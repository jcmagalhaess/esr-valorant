import { ILiveMatch, IRankedPlayer } from '../../shared/models/player.model';

// Dados fixos: ainda não há API por trás do ranking nem das partidas ao vivo.
// Mesmo critério de `schedule.fixture.ts` — os logos saem de `public/assets/img`
// e não de CDN de terceiro.
//
// Os cinco primeiros existem porque o Top #1 tem card próprio e o #2 ao #5
// entram na lista compacta: menos que isso não exercita o layout.

export const WEEKLY_RANKING: readonly IRankedPlayer[] = [
  {
    id: 'aspas',
    rank: 1,
    nickname: 'aspas',
    team: 'LEV',
    teamLogo: 'leviatan',
    agent: 'Jett',
    agentAvatar: 'jett',
    rating: 1.31,
    acs: 267,
    kd: 1.42,
    hs: 29,
  },
  {
    id: 'zekken',
    rank: 2,
    nickname: 'zekken',
    team: 'SEN',
    teamLogo: 'sentinels',
    agent: 'Raze',
    agentAvatar: 'raze',
    rating: 1.24,
    acs: 254,
    kd: 1.3,
    hs: 26,
  },
  {
    id: 'demon1',
    rank: 3,
    nickname: 'Demon1',
    team: 'G2',
    teamLogo: 'g2-esports',
    agent: 'Jett',
    agentAvatar: 'jett',
    rating: 1.21,
    acs: 249,
    kd: 1.27,
    hs: 24,
  },
  {
    id: 'cauanzin',
    rank: 4,
    nickname: 'Cauanzin',
    team: 'LOUD',
    teamLogo: 'loud-gc',
    agent: 'Killjoy',
    agentAvatar: 'killjoy',
    rating: 1.15,
    acs: 232,
    kd: 1.18,
    hs: 22,
  },
  {
    id: 'heat',
    rank: 5,
    nickname: 'Heat',
    team: 'MIBR',
    teamLogo: 'mibr-gc',
    agent: 'Omen',
    agentAvatar: 'omen',
    rating: 1.12,
    acs: 221,
    kd: 1.11,
    hs: 21,
  },
];

export const LIVE_MATCH: ILiveMatch = {
  id: 'lev-sen-vct-americas',
  league: 'VCT Americas',
  map: 'Ascent',
  mapNumber: 2,
  home: { name: 'LEVIATÁN', logo: 'leviatan', score: 1 },
  away: { name: 'SENTINELS', logo: 'sentinels', score: 0 },
};
