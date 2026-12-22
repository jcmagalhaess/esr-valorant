import { adrFrom, kastFrom, ratingFrom } from '../../../core/data/players.registry';
import {
  IHeadToHeadMatch,
  IMapResult,
  IScoreboardRow,
  IVetoStep,
} from '../models/match-detail.model';
import { IMatch, IMatchPlayer, ITeam } from '../models/match.model';
import { MATCHES } from './schedule.fixture';

/**
 * O que o Match Center mostra além do que a agenda já sabe: veto, scoreboard,
 * mapas e histórico de confrontos. Dados fixos — não há API.
 *
 * Tudo aqui é derivado do fixture de partidas, e não escrito à mão. São sete
 * partidas × dez jogadores × seis colunas: escrever à mão seria quatrocentos
 * números inventados, que ninguém revisa e que divergem do placar da partida
 * no primeiro `git merge`. Derivando, o scoreboard **fecha** com o resultado.
 */

/** Um mapa de Valorant costuma terminar perto disso. Base para converter ACS em abates. */
const ROUNDS = 22;

const MAP_NAMES = ['Ascent', 'Bind', 'Haven', 'Lotus', 'Split', 'Sunset', 'Icebox'] as const;

function seed(value: string): number {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) % 100_000;
  }

  return hash;
}

/**
 * Linha do scoreboard a partir do ACS e do K/D que a composição já tem.
 *
 * `deaths` sai de `kills / kd`, que é a definição de K/D — então a coluna
 * K-D nunca contradiz o K/D exibido no card da agenda para o mesmo jogador.
 *
 * ADR, KAST e rating vêm de `players.registry`, a mesma aritmética que monta a
 * linha de temporada do perfil. Fórmula própria aqui foi o que fazia o mesmo
 * jogo render rating 1.38 na aba "Partidas Recentes" e outro número no
 * scoreboard logo ao lado.
 */
function toRow(player: IMatchPlayer): IScoreboardRow {
  const kills = Math.round((player.acs / 13.5) * (ROUNDS / 22));
  const kd = Math.max(player.kd, 0.4);
  const deaths = Math.max(Math.round(kills / kd), 1);

  return {
    playerId: player.id,
    nickname: player.nickname,
    agent: player.agent,
    agentAvatar: player.agentAvatar,
    kills,
    deaths,
    assists: Math.round(kills * 0.35) + (seed(player.id) % 4),
    adr: adrFrom(player.acs),
    kast: kastFrom(kd),
    rating: ratingFrom(player.acs, kd),
  };
}

/**
 * Log de veto de um Bo3: ban, ban, pick, pick, ban, ban e o que sobra.
 *
 * A sequência é a real do formato, e não uma lista bonita: é ela que explica
 * por que o mapa 3 não foi escolhido por ninguém — e o passo `decider` existe
 * no modelo justamente para não escrever "LOUD escolheu" onde LOUD não
 * escolheu nada.
 */
function vetoFor(match: IMatch): IVetoStep[] {
  const base = seed(match.id);
  const pool = [...MAP_NAMES].sort(
    (a, b) => ((seed(a) + base) % 97) - ((seed(b) + base) % 97)
  );

  const steps: Omit<IVetoStep, 'order' | 'map'>[] = [
    { side: 'team1', action: 'ban' },
    { side: 'team2', action: 'ban' },
    { side: 'team1', action: 'pick' },
    { side: 'team2', action: 'pick' },
    { side: 'team1', action: 'ban' },
    { side: 'team2', action: 'ban' },
    { side: 'server', action: 'decider' },
  ];

  return steps.map((step, index) => ({ ...step, order: index + 1, map: pool[index] }));
}

/**
 * Os mapas jogados de uma partida, para quem precisa deles fora do Match
 * Center — o saldo de rounds do quadro de posições sai daqui.
 *
 * Exportado em vez de recalculado lá: duas derivações do mesmo placar
 * divergiriam, e a tabela do torneio passaria a contradizer o placar por mapa
 * que o Match Center mostra para a mesma série.
 */
export function playedMaps(match: IMatch): IMapResult[] {
  return mapsFor(match, vetoFor(match));
}

/** Os mapas jogados saem do veto: os dois `pick` e o `decider`, nessa ordem. */
function mapsFor(match: IMatch, veto: readonly IVetoStep[]): IMapResult[] {
  if (match.status === 'upcoming') return [];

  const played = veto
    .filter((step) => step.action !== 'ban')
    .slice(0, match.team1.score + match.team2.score || 1);

  return played.map((step, index) => {
    const team1Wins = index < match.team1.score;

    return {
      map: step.map,
      score1: team1Wins ? 13 : 8 + ((seed(step.map) + index) % 4),
      score2: team1Wins ? 8 + ((seed(step.map) + index) % 4) : 13,
    };
  });
}

/**
 * Confrontos anteriores entre os mesmos dois times, tirados da própria agenda.
 *
 * Só partidas **terminadas** e diferentes da atual. Nada é inventado aqui: se
 * os dois nunca se enfrentaram no fixture, o H2H abre vazio — que é o estado
 * honesto e o que a aba precisa saber desenhar.
 */
function h2hFor(match: IMatch): IHeadToHeadMatch[] {
  const pair = new Set([match.team1.id, match.team2.id]);

  return MATCHES.filter(
    (other) =>
      other.id !== match.id &&
      other.status === 'finished' &&
      pair.has(other.team1.id) &&
      pair.has(other.team2.id)
  ).map((other) => {
    // Reorientado para a ordem `team1`–`team2` **da partida atual**: sem isso,
    // um confronto antigo com os lados invertidos leria 0-2 onde foi 2-0.
    const sameOrder = other.team1.id === match.team1.id;
    const [side1, side2] = sameOrder ? [other.team1, other.team2] : [other.team2, other.team1];
    const winner: ITeam | undefined = [side1, side2].find((side) => side.winner);

    return {
      matchId: other.id,
      date: other.date,
      event: other.event.name,
      score1: side1.score,
      score2: side2.score,
      winnerId: winner?.id ?? null,
    };
  });
}

/** Forma crua, como um endpoint de detalhe devolveria — é o que o adapter valida. */
export function matchDetailPayload(match: IMatch): unknown {
  const veto = vetoFor(match);
  const started = match.status !== 'upcoming';

  return {
    bestOf: 3,
    veto,
    maps: mapsFor(match, veto),
    // Sem estatística de jogo que não houve: partida futura abre o scoreboard
    // vazio, e a aba mostra o estado em vez de uma tabela de zeros.
    scoreboard1: started ? match.team1.roster.map(toRow) : [],
    scoreboard2: started ? match.team2.roster.map(toRow) : [],
    h2h: { matches: h2hFor(match) },
  };
}
