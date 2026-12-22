import { MATCHES } from '../../features/schedule/data/schedule.fixture';
import { IMatch, ITeam } from '../../features/schedule/models/match.model';
import { roleForAgent } from '../../shared/models/player.model';
import {
  IMapStat,
  IRosterSlot,
  ITeamDetail,
  ITeamRecentMatch,
  ITeamSplit,
  lineAverages,
  teamShort,
} from '../../shared/models/team.model';
import { ITrophy } from '../../shared/models/trophy.model';
import { clamp } from '../../shared/utils/guards';
import { findPlayerSeason, ratingFrom } from './players.registry';

/**
 * Perfis de time. Dados fixos, mesma política do `players.fixture`.
 *
 * O elenco sai das composições da agenda, que é a única fonte real que
 * existe hoje. Troféus são escritos à mão para os times que têm; os demais
 * abrem sem prateleira, que é o estado vazio que a tela precisa desenhar.
 */

const trophy = (id: string, event: string, year: number, kind: ITrophy['kind'], logo: string): ITrophy =>
  ({ id, event, year, kind, logo });

const CHAMPIONS = 'valorant-champions-2024';

const TROPHIES: Record<string, readonly ITrophy[]> = {
  sentinels: [
    trophy('sen-reykjavik-2021', 'Masters Reykjavík', 2021, 'champion', CHAMPIONS),
    trophy('sen-madrid-2024', 'Masters Madrid', 2024, 'champion', CHAMPIONS),
  ],
  fnatic: [
    trophy('fnc-lock-in-2023', 'LOCK//IN São Paulo', 2023, 'champion', CHAMPIONS),
    trophy('fnc-tokyo-2023', 'Masters Tokyo', 2023, 'champion', CHAMPIONS),
    trophy('fnc-champions-2023', 'Valorant Champions', 2023, 'runner-up', CHAMPIONS),
  ],
  'paper-rex': [
    trophy('prx-champions-2024', 'Valorant Champions', 2024, 'runner-up', CHAMPIONS),
    trophy('prx-pacific-2024', 'Champions Tour Pacific', 2024, 'champion', CHAMPIONS),
  ],
  leviatan: [
    trophy('lev-americas-2024', 'Champions Tour Americas', 2024, 'runner-up', 'americas-ascension-2024'),
  ],
  'loud-gc': [
    trophy('loudgc-gc-2024', 'Game Changers Brazil', 2024, 'champion', 'game-changers-2024-brazil'),
  ],
  drx: [
    trophy('drx-pacific-2023', 'Champions Tour Pacific', 2023, 'champion', CHAMPIONS),
  ],
};

/**
 * Pool de mapas do ato atual.
 *
 * Os sete mapas são os mesmos para todo time; o que muda é o aproveitamento,
 * derivado do `id` logo abaixo. Uma pool por time escrita à mão seria
 * noventa linhas de número inventado com a mesma informação dentro.
 */
const MAPS = ['Ascent', 'Bind', 'Haven', 'Lotus', 'Split', 'Sunset', 'Icebox'] as const;

/**
 * Hash estável do `id`, para derivar números que variam por time e **não**
 * mudam a cada reload.
 *
 * `Math.random()` aqui faria o win rate do mapa dançar entre dois cliques no
 * dropdown, e um teste em cima disso seria instável por construção.
 */
function seed(value: string): number {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) % 100_000;
  }

  return hash;
}

function mapPool(teamId: string, splitIndex: number): IMapStat[] {
  const base = seed(teamId) + splitIndex * 17;

  return MAPS.map((map, index) => {
    const spread = (base + index * 37) % 46;

    return {
      map,
      winRate: clamp(32 + spread, 0, 100),
      played: 4 + ((base + index * 11) % 17),
    };
  }).sort((a, b) => b.winRate - a.winRate);
}

/**
 * Quanto o recorte anterior rende a menos que o atual.
 *
 * O elenco é o mesmo, um ano antes: meta diferente, mapas diferentes, menos
 * entrosamento. 6% é o suficiente para as barras da comparação terem o que
 * mostrar sem fabricar um abismo que ninguém acreditaria.
 */
const PREVIOUS_SPLIT_FACTOR = 0.94;

/**
 * Elenco de um recorte, com os números da **lista única** de jogadores.
 *
 * O split atual usa a linha de temporada exata, então a tira de elenco, o
 * ranking e o modal do jogador mostram o mesmo rating. O anterior aplica o
 * fator acima — é um ano antes, e exibir o mesmo número nos dois faria o
 * dropdown de Ano/Split trocar o rótulo sem trocar nada.
 *
 * Os cinco titulares ficam nos dois recortes. A versão anterior removia um
 * deles para "mostrar a mudança de elenco", mas o fixture não tem histórico de
 * line: a saída era inventada, e a comparação abria 5 contra 4.
 */
function rosterOf(side: ITeam, splitIndex: number): IRosterSlot[] {
  const factor = splitIndex === 0 ? 1 : PREVIOUS_SPLIT_FACTOR;

  return side.roster.map((player) => {
    const season = findPlayerSeason(player.id);
    const acs = Math.round((season?.acs ?? player.acs) * factor);
    const kd = Number(((season?.kd ?? player.kd) * factor).toFixed(2));

    return {
      playerId: player.id,
      nickname: season?.nickname ?? player.nickname,
      agent: season?.agent ?? player.agent,
      agentAvatar: season?.agentAvatar ?? player.agentAvatar,
      role: roleForAgent(season?.agent ?? player.agent),
      rating: ratingFrom(acs, kd),
      acs,
      kd,
    };
  });
}

function recentOf(teamId: string): ITeamRecentMatch[] {
  const played: ITeamRecentMatch[] = [];

  for (const match of MATCHES) {
    const side = match.team1.id === teamId ? match.team1 : match.team2.id === teamId ? match.team2 : null;

    if (side === null || match.status === 'upcoming') continue;

    const other = side === match.team1 ? match.team2 : match.team1;

    played.push({
      matchId: match.id,
      date: match.date,
      opponent: { id: other.id, name: other.name, logo: other.logo },
      result: side.winner ? 'win' : 'loss',
      score: `${ side.score }-${ other.score }`,
      event: match.event.name,
    });
  }

  return played.reverse();
}

/**
 * Dois recortes por time: o atual e o anterior, que é o que o dropdown compara.
 *
 * O rótulo nomeia o torneio, e não um "Stage" genérico — é como a imprensa
 * escreve e é o que torna "LOUD GC · 2026 Split 2" uma line reconhecível na
 * tela de comparação.
 */
const SPLITS: readonly { suffix: string; label: string; year: number }[] = [
  { suffix: 'split-2', label: '2026 · Split 2', year: 2026 },
  { suffix: 'champions', label: '2025 · Champions', year: 2025 },
];

function splitsOf(teamId: string, side: ITeam): ITeamSplit[] {
  const base = seed(teamId);
  const recent = recentOf(teamId);

  return SPLITS.map((split, index) => {
    const worldRank = 1 + ((base + index * 13) % 24);

    return {
      id: `${ split.year }-${ split.suffix }`,
      label: split.label,
      year: split.year,
      roster: rosterOf(side, index),
      mapPool: mapPool(teamId, index),
      worldRank,
      peakRank: Math.max(1, worldRank - ((base + index) % 6)),
      winRate: clamp(42 + ((base + index * 29) % 38), 0, 100),
      averageAge: Number((21 + ((base + index * 7) % 50) / 10).toFixed(1)),
      recent: index === 0 ? recent : recent.slice(1),
    };
  });
}

/** Todo time que aparece em alguma partida, sem repetir. */
const SIDES = new Map<string, ITeam>();

for (const match of MATCHES as readonly IMatch[]) {
  SIDES.set(match.team1.id, match.team1);
  SIDES.set(match.team2.id, match.team2);
}

const BY_ID = new Map<string, ITeamDetail>(
  [...SIDES.entries()].map(([id, side]) => {
    const match = MATCHES.find((item) => item.team1.id === id || item.team2.id === id);

    return [
      id,
      {
        id,
        name: side.name,
        logo: side.logo,
        region: match?.region ?? 'americas',
        trophies: TROPHIES[id] ?? [],
        splits: splitsOf(id, side),
      },
    ];
  })
);

export function findTeamDetail(id: string): ITeamDetail | null {
  return BY_ID.get(id) ?? null;
}

export const ALL_TEAM_DETAILS: readonly ITeamDetail[] = [...BY_ID.values()];

/**
 * Ordem do Global Ranking: aproveitamento primeiro, rating médio do elenco
 * desempatando.
 *
 * Os dois números são os que a linha mostra, e é de propósito — um ranking
 * ordenado por uma métrica escondida é um ranking que parece fora de ordem.
 * O rating vem de `lineAverages`, a mesma função que a tela de comparação usa,
 * então a média da linha do ranking e a barra da comparação nunca divergem.
 */
function rankScore(split: ITeamSplit): { winRate: number; rating: number } {
  return { winRate: split.winRate, rating: lineAverages(split).rating };
}

function byScore(
  a: { winRate: number; rating: number; name: string },
  b: { winRate: number; rating: number; name: string }
): number {
  return b.winRate - a.winRate || b.rating - a.rating || a.name.localeCompare(b.name);
}

/**
 * A forma crua do Global Ranking, como um endpoint devolveria.
 *
 * **A variação sai do recorte anterior**, e não de um delta escrito à mão. É a
 * única posição passada que existe: o fixture não tem histórico semanal. Quando
 * a API entrar, `previousPosition` passa a ser o retrato da semana anterior e
 * nada mais muda — a tela já desenha a seta a partir das duas posições, pela
 * mesma `positionMove` do quadro de posições do torneio.
 *
 * Time com um recorte só entra com `previousPosition: null`, que a seta lê como
 * "novo" — e não como "manteve", que afirmaria uma posição anterior que não
 * existe.
 *
 * A lista entra por parâmetro, com o catálogo como padrão, porque é a única
 * entrada da função: sem isso não há como exercitar um time degenerado sem
 * adulterar o fixture do resto da suíte.
 */
export function teamRankingPayload(teams: readonly ITeamDetail[] = ALL_TEAM_DETAILS): unknown {
  const entries = teams
    // O descarte vem **antes** do `map`, e não depois.
    //
    // `rankScore` lê `split.winRate` e `split.roster`: um time sem recorte
    // publicado estourava dentro do `map`, antes de chegar ao filtro que o
    // descartaria. O fixture sempre devolve dois splits, então nada aparecia —
    // mas `splits` é `asArray` no adapter, e uma resposta sem recorte derrubava
    // o ranking inteiro em vez de custar uma linha.
    .filter((team) => team.splits.length > 0)
    .map((team) => {
      const current = team.splits[0];
      const previous = team.splits[1];

      return {
        team,
        current,
        previous,
        currentScore: { ...rankScore(current), name: team.name },
        previousScore:
          previous === undefined ? null : { ...rankScore(previous), name: team.name },
      };
    });

  // A ordem anterior é calculada sobre **quem tinha recorte anterior**, e só
  // depois casada por id. Ordenar a lista inteira com os ausentes no fim daria
  // a eles uma posição antiga inventada.
  const previousOrder = new Map(
    entries
      .filter((entry) => entry.previousScore !== null)
      .sort((a, b) => byScore(a.previousScore!, b.previousScore!))
      .map((entry, index) => [entry.team.id, index + 1])
  );

  return entries
    .sort((a, b) => byScore(a.currentScore, b.currentScore))
    .map((entry, index) => ({
      team: { id: entry.team.id, name: entry.team.name, logo: entry.team.logo },
      short: teamShort(entry.team),
      position: index + 1,
      previousPosition: previousOrder.get(entry.team.id) ?? null,
      region: entry.team.region,
      winRate: entry.currentScore.winRate,
      rating: entry.currentScore.rating,
      splitId: entry.current.id,
      roster: entry.current.roster,
    }));
}
