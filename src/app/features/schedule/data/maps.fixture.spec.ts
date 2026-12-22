import { currentMapOf, playedMaps } from './maps.fixture';
import { MATCHES } from './schedule.fixture';

describe('maps.fixture', () => {
  const finished = MATCHES.filter((match) => match.status !== 'upcoming');

  it('não desenha mapa de partida que não começou', () => {
    // Inventar um mapa encheria o card fechado com um placar que não houve.
    for (const match of MATCHES.filter((entry) => entry.status === 'upcoming')) {
      expect(playedMaps(match)).withContext(match.id).toEqual([]);
      expect(currentMapOf(match)).withContext(match.id).toBeNull();
    }
  });

  it('dá cinco agentes **distintos** a cada lado, em cada mapa', () => {
    // Dois Razes no mesmo time é impossível no jogo, e é um erro que passa
    // batido porque cada jogador, sozinho, está plausível.
    for (const match of finished) {
      for (const map of playedMaps(match)) {
        for (const [side, composition] of [
          ['team1', map.composition1],
          ['team2', map.composition2],
        ] as const) {
          const agents = composition.map((player) => player.agent);

          expect(new Set(agents).size)
            .withContext(`${ match.id } · ${ map.map } · ${ side }: ${ agents.join(', ') }`)
            .toBe(agents.length);
        }
      }
    }
  });

  it('mantém os cinco jogadores do elenco em todos os mapas', () => {
    for (const match of finished) {
      for (const map of playedMaps(match)) {
        expect(map.composition1.map((player) => player.playerId))
          .toEqual(match.team1.roster.map((player) => player.id));
      }
    }
  });

  it('troca de agente entre mapas, que é o motivo de a composição ser por mapa', () => {
    const series = finished.map(playedMaps).find((maps) => maps.length > 1);

    expect(series).withContext('nenhuma série com dois mapas no fixture').toBeDefined();

    const [first, second] = series!;
    const agentsOf = (map: typeof first) => map.composition1.map((player) => player.agent).join('|');

    expect(agentsOf(first)).not.toBe(agentsOf(second));
  });

  it('é determinístico: a mesma série devolve sempre os mesmos mapas', () => {
    // `Math.random()` aqui faria a composição mudar a cada clique no accordion
    // e qualquer teste em cima dela seria instável por construção.
    for (const match of finished) {
      expect(playedMaps(match)).toEqual(playedMaps(match));
    }
  });

  it('o mapa atual é o último da série — o que o card fechado mostra', () => {
    for (const match of finished) {
      const maps = playedMaps(match);

      expect(currentMapOf(match)).toEqual(maps[maps.length - 1]);
      // E é o mesmo que a agenda já carrega, para o card não contradizer o
      // Match Center da mesma partida.
      expect(match.currentMap?.map).toBe(maps[maps.length - 1].map);
    }
  });
});
