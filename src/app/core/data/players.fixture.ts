import {
  ICareerEntry,
  IPlayerDetail,
  IPlayerRecentMatch,
  roleForAgent,
} from '../../shared/models/player.model';
import { ITeamRef } from '../../shared/models/team.model';
import { ITrophy } from '../../shared/models/trophy.model';
import {
  appearancesOf,
  findPlayerSeason,
  IPlayerSeason,
  ratingFrom,
  toPlayerStats,
} from './players.registry';

/**
 * Perfis de jogador. Dados fixos — ainda não há API.
 *
 * **Os números não estão aqui.** Nick, agente, time, rating, ACS e as seis
 * barras saem todos de `players.registry.ts`, que é a lista única; este arquivo
 * acrescenta só o que a agenda não tem como saber — nome civil, país, idade,
 * troféus e carreira — para os nomes que a tela coloca em destaque.
 *
 * A divisão importa: era por declarar `stats` aqui que `aspas` abria com rating
 * 1.21 no modal enquanto o ranking mostrava 1.31 para a mesma semana. Biografia
 * é escrita à mão porque não dá para derivá-la; estatística não é, e deixar as
 * duas no mesmo lugar foi o que permitiu a contradição.
 *
 * Quem não está aqui também abre: o perfil é montado só com a linha do
 * registro. Um perfil vazio para quarenta dos cinquenta jogadores de roster não
 * demonstra a tela, demonstra o buraco.
 */

const ref = (id: string, name: string): ITeamRef => ({ id, name, logo: id });

const trophy = (id: string, event: string, year: number, kind: ITrophy['kind'], logo: string): ITrophy =>
  ({ id, event, year, kind, logo });

const CHAMPIONS_24 = 'valorant-champions-2024';

/**
 * O que a agenda não sabe sobre um jogador: quem ele é fora do placar.
 *
 * **Sem `country` aqui.** A nacionalidade mora em `nationalities.ts`, que é a
 * lista única — a tabela de Statistics e este perfil leem de lá. Declará-la nos
 * dois lugares é exatamente como `aspas` abriu com rating 1.21 no modal e 1.31
 * no ranking: duas fontes para o mesmo fato, divergindo em silêncio.
 */
interface IPlayerBio {
  id: string;
  realName: string;
  age: number;
  trophies: readonly ITrophy[];
  /** Passagens anteriores. A atual é derivada do time em que ele joga hoje. */
  career: readonly ICareerEntry[];
}

const BIOS: readonly IPlayerBio[] = [
  {
    id: 'aspas',
    realName: 'Erick Santos',
    age: 22,
    trophies: [
      trophy('aspas-champions-2022', 'Valorant Champions', 2022, 'champion', CHAMPIONS_24),
      trophy('aspas-champions-mvp-2022', 'Valorant Champions', 2022, 'mvp', CHAMPIONS_24),
      trophy('aspas-americas-2024', 'Champions Tour Americas', 2024, 'runner-up', 'americas-ascension-2024'),
    ],
    career: [{ team: ref('loud', 'LOUD'), from: 2021, to: 2023, role: 'Duelista' }],
  },
  {
    id: 'tenz',
    realName: 'Tyson Ngo',
    age: 24,
    trophies: [
      trophy('tenz-masters-2021', 'Masters Reykjavík', 2021, 'champion', CHAMPIONS_24),
      trophy('tenz-madrid-2024', 'Masters Madrid', 2024, 'champion', CHAMPIONS_24),
    ],
    career: [{ team: ref('cloud9', 'Cloud9'), from: 2020, to: 2021, role: 'Duelista' }],
  },
  {
    id: 'derke',
    realName: 'Nikita Sirmitev',
    age: 23,
    trophies: [
      trophy('derke-lock-in-2023', 'LOCK//IN São Paulo', 2023, 'champion', CHAMPIONS_24),
      trophy('derke-tokyo-2023', 'Masters Tokyo', 2023, 'champion', CHAMPIONS_24),
    ],
    career: [],
  },
  {
    id: 'f0rsaken',
    realName: 'Jason Susanto',
    age: 22,
    trophies: [
      trophy('forsaken-champions-2024', 'Valorant Champions', 2024, 'runner-up', CHAMPIONS_24),
      trophy('forsaken-pacific-2024', 'Champions Tour Pacific', 2024, 'champion', CHAMPIONS_24),
    ],
    career: [],
  },
  {
    id: 'zekken',
    realName: 'Zachary Patrone',
    age: 21,
    trophies: [
      trophy('zekken-madrid-2024', 'Masters Madrid', 2024, 'champion', CHAMPIONS_24),
    ],
    career: [{ team: ref('xset', 'XSET'), from: 2021, to: 2022, role: 'Duelista' }],
  },
  {
    id: 'cauanzin',
    realName: 'Cauan Pereira',
    age: 20,
    trophies: [
      trophy('cauanzin-gc-2024', 'Game Changers Brazil', 2024, 'champion', 'game-changers-2024-brazil'),
    ],
    career: [],
  },
];

const BIO_BY_ID = new Map(BIOS.map((bio) => [bio.id, bio]));

/**
 * O `id` do fixture de rosters é o nick em minúsculas, e `f0rsakeN` vira
 * `f0rsaken`. A biografia usa a mesma chave de propósito — um segundo
 * identificador para manter em sincronia com o primeiro é só mais uma forma de
 * divergir.
 */
function bioOf(id: string): IPlayerBio | null {
  return BIO_BY_ID.get(id) ?? null;
}

/**
 * Partidas recentes a partir das aparições reais do jogador.
 *
 * O rating de cada linha é o **daquela** partida, pela mesma `ratingFrom` que o
 * scoreboard do Match Center usa — clicar na linha e ver outro número seria a
 * mesma contradição que este módulo existe para fechar.
 */
function recentOf(id: string): IPlayerRecentMatch[] {
  return appearancesOf(id)
    .slice(-5)
    .reverse()
    .map((entry) => ({
      matchId: entry.matchId,
      // A data vem da agenda, e quem a formata é o perfil, com o fuso do
      // `ClockService` — nunca um `new Date()` dentro do componente.
      date: entry.date,
      opponent: { id: entry.opponent.id, name: entry.opponent.name, logo: entry.opponent.logo },
      result: entry.won ? 'win' : 'loss',
      score: `${ entry.side.score }-${ entry.opponent.score }`,
      map: '—',
      rating: ratingFrom(entry.player.acs, entry.player.kd),
    }));
}

/**
 * Carreira: as passagens anteriores escritas à mão, mais a atual, derivada do
 * time em que o jogador aparece hoje.
 *
 * A atual não é escrita: duplicá-la aqui faria o perfil continuar dizendo
 * "LEVIATÁN desde 2023" depois de uma troca na agenda.
 */
function careerOf(season: IPlayerSeason, bio: IPlayerBio | null): ICareerEntry[] {
  const previous = bio?.career ?? [];
  const since = previous.reduce((latest, entry) => Math.max(latest, entry.to ?? entry.from), 2024);

  return [
    ...previous,
    { team: season.team, from: since, to: null, role: roleForAgent(season.agent) },
  ];
}

export function findPlayerDetail(id: string): IPlayerDetail | null {
  const season = findPlayerSeason(id);

  // Id que não casa com ninguém devolve `null`, e a tela abre "não encontrado"
  // em vez de 404 — mesma política do `:filter` desconhecido.
  if (season === null) return null;

  const bio = bioOf(id);

  return {
    id: season.id,
    nickname: season.nickname,
    realName: bio?.realName ?? '',
    // Da lista única, e não da biografia: é o mesmo país que a tabela de
    // Statistics mostra para este jogador.
    country: season.country,
    agent: season.agent,
    agentAvatar: season.agentAvatar,
    age: bio?.age ?? 0,
    team: season.team,
    stats: toPlayerStats(season.acs, season.kd),
    // Sem troféu inventado: a prateleira some para quem não tem, que é o
    // estado vazio que a tela precisa saber desenhar.
    trophies: bio?.trophies ?? [],
    recent: recentOf(id),
    career: careerOf(season, bio),
  };
}

/** Quem tem biografia escrita — os nomes que a tela coloca em destaque. */
export const FEATURED_PLAYER_IDS: readonly string[] = BIOS.map((bio) => bio.id);
