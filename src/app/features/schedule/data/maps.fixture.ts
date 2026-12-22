import { agentsForRole, roleForAgent } from '../../../shared/models/player.model';
import { IMapPlayer, IMapResult, IVetoStep } from '../models/match-detail.model';
import { IMatch, IMatchPlayer, ITeam } from '../models/match.model';

/**
 * De onde saem os mapas de uma série: veto, placar por mapa e **a composição
 * de cada mapa**.
 *
 * Vive fora de `match-detail.fixture` porque dois arquivos precisam da mesma
 * conta: o detalhe, que desenha o veto e o scoreboard, e a própria agenda, que
 * mostra `Bind • 11-9` no card fechado. Com a derivação escrita nos dois, a
 * linha do card discordaria do Match Center da mesma partida — e ninguém
 * descobre isso num `git diff`.
 *
 * Recebe `IMatch` por parâmetro, e não importa `MATCHES`: é o que mantém este
 * módulo utilizável pelo próprio `schedule.fixture`, que é quem constrói as
 * partidas.
 */

const MAP_NAMES = ['Ascent', 'Bind', 'Haven', 'Lotus', 'Split', 'Sunset', 'Icebox'] as const;

/** Um mapa de Valorant costuma terminar perto disso. Base para converter ACS em abates. */
const ROUNDS = 22;

/**
 * Hash estável de uma string.
 *
 * `Math.random()` aqui faria a composição do mapa 2 mudar a cada clique no
 * accordion, e um teste em cima dela seria instável por construção.
 */
export function seed(value: string): number {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) % 100_000;
  }

  return hash;
}

/**
 * Log de veto de um Bo3: ban, ban, pick, pick, ban, ban e o que sobra.
 *
 * A sequência é a real do formato, e não uma lista bonita: é ela que explica
 * por que o mapa 3 não foi escolhido por ninguém — e o passo `decider` existe
 * no modelo justamente para não escrever "LOUD escolheu" onde LOUD não
 * escolheu nada.
 */
export function vetoFor(match: IMatch): IVetoStep[] {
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
 * Variação por mapa, entre 0.85 e 1.15.
 *
 * O mesmo jogador não repete o jogo em todos os mapas, e sem isto a tabela de
 * um mapa seria idêntica à do outro — o seletor de mapa trocaria o título e
 * mais nada.
 */
function variation(key: string): number {
  return 0.85 + ((seed(key) % 31) / 100);
}

/**
 * O agente daquele jogador **naquele** mapa.
 *
 * No primeiro mapa todo mundo começa no agente principal; dos seguintes em
 * diante, parte do elenco troca dentro da **mesma função** — é o que acontece
 * de verdade quando o mapa muda, e é o motivo de a composição ser por mapa e
 * não por série. A troca é determinística: o mesmo mapa devolve sempre o mesmo
 * agente.
 */
function agentFor(player: IMatchPlayer, map: string, index: number, taken: ReadonlySet<string>): string {
  const pool = agentsForRole(roleForAgent(player.agent));
  const first = index === 0 || pool.length === 0
    ? player.agent
    : pool[seed(`${ player.id }:${ map }`) % pool.length];

  if (!taken.has(first)) return first;

  // **Agente é único por time num mapa.** Sem esta varredura, dois jogadores
  // da mesma função sorteavam o mesmo nome e a composição mostrava dois Razes
  // no mesmo lado — impossível no jogo, e o tipo de erro que passa batido
  // porque cada jogador, sozinho, está plausível.
  const free = pool.find((agent) => !taken.has(agent));

  return free ?? (taken.has(player.agent) ? first : player.agent);
}

function mapPlayer(
  player: IMatchPlayer,
  map: string,
  index: number,
  taken: ReadonlySet<string>
): IMapPlayer {
  const factor = variation(`${ player.id }:${ map }:acs`);
  const acs = Math.round(player.acs * factor);
  const kills = Math.max(Math.round((acs / 13.5) * (ROUNDS / 22)), 1);
  const kd = Math.max(player.kd * variation(`${ player.id }:${ map }:kd`), 0.4);
  const agent = agentFor(player, map, index, taken);

  return {
    playerId: player.id,
    nickname: player.nickname,
    agent,
    // O nome do agente em minúsculas é a chave do retrato, como no resto do
    // remote: agente fora da tabela cai nas iniciais.
    agentAvatar: agent.toLowerCase(),
    kills,
    deaths: Math.max(Math.round(kills / kd), 1),
    acs,
  };
}

/**
 * A escalação de um lado naquele mapa.
 *
 * O conjunto de agentes já escolhidos atravessa os cinco jogadores: é o que
 * garante cinco agentes distintos, como no jogo.
 */
function composition(side: ITeam, map: string, index: number): IMapPlayer[] {
  const taken = new Set<string>();

  return side.roster.map((player) => {
    const picked = mapPlayer(player, map, index, taken);

    taken.add(picked.agent);

    return picked;
  });
}

/**
 * Os mapas jogados saem do veto: os dois `pick` e o `decider`, nessa ordem.
 *
 * Partida que não começou devolve lista vazia — não há mapa jogado num jogo
 * que não houve, e inventar um encheria o card fechado com um placar falso.
 */
export function playedMaps(match: IMatch): IMapResult[] {
  if (match.status === 'upcoming') return [];

  const played = vetoFor(match)
    .filter((step) => step.action !== 'ban')
    .slice(0, match.team1.score + match.team2.score || 1);

  return played.map((step, index) => {
    const team1Wins = index < match.team1.score;

    return {
      map: step.map,
      score1: team1Wins ? 13 : 8 + ((seed(step.map) + index) % 4),
      score2: team1Wins ? 8 + ((seed(step.map) + index) % 4) : 13,
      composition1: composition(match.team1, step.map, index),
      composition2: composition(match.team2, step.map, index),
    };
  });
}

/**
 * O mapa em jogo, ou o último decidido. `null` antes de começar.
 *
 * É a linha `Bind • 11-9` do card fechado. Sai da mesma `playedMaps`, então
 * abrir o Match Center mostra o mesmo mapa com o mesmo placar.
 */
export function currentMapOf(match: IMatch): IMapResult | null {
  const maps = playedMaps(match);

  return maps[maps.length - 1] ?? null;
}
