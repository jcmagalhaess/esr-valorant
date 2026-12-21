import { ILiveMatch } from '../../shared/models/player.model';

// Dados fixos: ainda não há API por trás da partida em destaque. Mesmo critério
// de `schedule.fixture.ts` — os logos saem de `public/assets/img` e não de CDN
// de terceiro.
//
// O Weekly Ranking saiu daqui. Ele era uma segunda lista de jogadores, escrita
// à mão ao lado da do perfil, e as duas divergiam: `aspas` aparecia com rating
// 1.31 nesta e 1.21 na outra. Hoje o ranking é um recorte de
// `players.registry.ts`, servido por `CatalogService.ranking()`.

export const LIVE_MATCH: ILiveMatch = {
  id: 'lev-sen-vct-americas',
  league: 'VCT Americas',
  map: 'Ascent',
  mapNumber: 2,
  home: { name: 'LEVIATÁN', logo: 'leviatan', score: 1 },
  away: { name: 'SENTINELS', logo: 'sentinels', score: 0 },
};
