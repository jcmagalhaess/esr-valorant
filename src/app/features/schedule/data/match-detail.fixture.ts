import { adrFrom, kastFrom, ratingFrom } from '../../../core/data/players.registry';
import { IHeadToHeadMatch, IScoreboardRow } from '../models/match-detail.model';
import { IMatch, IMatchPlayer, ITeam } from '../models/match.model';
import { playedMaps, seed, vetoFor } from './maps.fixture';
import { MATCHES } from './schedule.fixture';

/**
 * O que o Match Center mostra além do que a agenda já sabe: veto, scoreboard,
 * mapas e histórico de confrontos. Dados fixos — não há API.
 *
 * Tudo aqui é derivado do fixture de partidas, e não escrito à mão. São sete
 * partidas × dez jogadores × seis colunas: escrever à mão seria quatrocentos
 * números inventados, que ninguém revisa e que divergem do placar da partida
 * no primeiro `git merge`. Derivando, o scoreboard **fecha** com o resultado.
 *
 * Veto, placar por mapa e composição por mapa saíram para `maps.fixture`: a
 * própria agenda precisa deles para escrever `Bind • 11-9` no card fechado, e
 * duas derivações do mesmo placar discordariam.
 */

/** Um mapa de Valorant costuma terminar perto disso. Base para converter ACS em abates. */
const ROUNDS = 22;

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
  const started = match.status !== 'upcoming';

  return {
    bestOf: match.bestOf,
    veto: vetoFor(match),
    maps: playedMaps(match),
    // Sem estatística de jogo que não houve: partida futura abre o scoreboard
    // vazio, e a aba mostra o estado em vez de uma tabela de zeros.
    scoreboard1: started ? match.team1.roster.map(toRow) : [],
    scoreboard2: started ? match.team2.roster.map(toRow) : [],
    h2h: { matches: h2hFor(match) },
  };
}
