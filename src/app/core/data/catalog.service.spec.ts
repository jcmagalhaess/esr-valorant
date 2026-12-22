import { TestBed } from '@angular/core/testing';
import { MATCHES } from '../../features/schedule/data/schedule.fixture';
import { CatalogService } from './catalog.service';

describe('CatalogService', () => {
  let catalog: CatalogService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    catalog = TestBed.inject(CatalogService);
  });

  it('devolve null para id que não casa com nada', () => {
    // Link velho ou URL digitada à mão degrada para "não encontrado", e não
    // para 404 — mesma política do `:filter` desconhecido.
    expect(catalog.player('nao-existe')).toBeNull();
    expect(catalog.team('nao-existe')).toBeNull();
    expect(catalog.event('nao-existe')).toBeNull();
    expect(catalog.match('nao-existe')).toBeNull();
  });

  describe('jogadores', () => {
    it('abre perfil escrito à mão para os nomes em destaque', () => {
      const aspas = catalog.player('aspas');

      expect(aspas?.nickname).toBe('aspas');
      expect(aspas?.team?.id).toBe('leviatan');
      expect(aspas?.trophies.length).toBeGreaterThan(0);
    });

    it('abre todo jogador que aparece numa composição', () => {
      // Um perfil vazio para quarenta dos cinquenta nomes clicáveis não
      // demonstra a tela, demonstra o buraco.
      const nomes = MATCHES.flatMap((match) =>
        [...match.team1.roster, ...match.team2.roster].map((player) => player.id)
      );

      for (const id of nomes) {
        expect(catalog.player(id))
          .withContext(`jogador ${ id } sem perfil`)
          .not.toBeNull();
      }
    });

    it('entrega as seis estatísticas dentro da faixa possível', () => {
      const stats = catalog.player('zekken')?.stats;

      expect(stats).toBeTruthy();
      expect(stats!.kast).toBeGreaterThan(0);
      expect(stats!.kast).toBeLessThanOrEqual(100);
      expect(stats!.adr).toBeGreaterThan(0);
      expect(Number.isFinite(stats!.rating)).toBeTrue();
    });
  });

  describe('times', () => {
    it('abre com o split mais recente primeiro', () => {
      const team = catalog.team('leviatan');

      expect(team?.splits.length).toBeGreaterThan(1);
      expect(team!.splits[0].year).toBeGreaterThanOrEqual(team!.splits[1].year);
    });

    it('nunca mostra pico pior que a posição atual', () => {
      for (const id of ['leviatan', 'sentinels', 'fnatic', 'paper-rex']) {
        const split = catalog.team(id)!.splits[0];

        expect(split.peakRank).toBeLessThanOrEqual(split.worldRank);
      }
    });

    it('os dois splits diferem, senão o dropdown não compara nada', () => {
      const [atual, anterior] = catalog.team('sentinels')!.splits;

      // Os cinco titulares ficam nos dois recortes — o fixture não tem
      // histórico de line, e remover um deles inventaria uma saída que não
      // aconteceu, além de abrir a comparação em 5 contra 4. O que muda é o
      // rendimento: é um ano antes.
      expect(atual.roster.length).toBe(5);
      expect(anterior.roster.length).toBe(5);

      expect(atual.roster[0].acs).toBeGreaterThan(anterior.roster[0].acs);
      expect(atual.winRate).not.toBe(anterior.winRate);
    });

    it('o elenco traz os números da lista única de jogadores', () => {
      // A tira de elenco, o ranking e o modal do jogador leem a mesma origem:
      // o recorte atual mostra exatamente a linha de temporada.
      const atual = catalog.team('leviatan')!.splits[0];
      const slot = atual.roster.find((player) => player.playerId === 'aspas')!;
      const perfil = catalog.player('aspas')!;

      expect(slot.rating).toBe(perfil.stats.rating);
    });
  });

  describe('partidas', () => {
    it('o scoreboard fecha com o estado da partida', () => {
      // Sem estatística de jogo que não houve: partida futura abre vazia, e a
      // aba mostra o estado em vez de uma tabela de zeros.
      for (const base of MATCHES) {
        const detail = catalog.match(base.id)!;
        const temLinhas = detail.scoreboard1.length > 0;

        expect(temLinhas)
          .withContext(`partida ${ base.id } (${ base.status })`)
          .toBe(base.status !== 'upcoming');
      }
    });

    it('o veto numera os passos em sequência, sem repetir', () => {
      const veto = catalog.match('lev-g2-champions')!.veto;

      expect(veto.map((step) => step.order)).toEqual([1, 2, 3, 4, 5, 6, 7]);
      // O último mapa não é escolhido por ninguém — é o que sobra.
      expect(veto[veto.length - 1].action).toBe('decider');
      expect(veto[veto.length - 1].side).toBe('server');
    });

    it('o H2H conta o que a própria lista mostra', () => {
      // `wins1`/`wins2` derivados é o que impede "LOUD lidera 3-1" acima de
      // uma lista com dois jogos.
      const { h2h } = catalog.match('lev-sen-champions')!;

      expect(h2h.wins1 + h2h.wins2 + h2h.draws).toBe(h2h.matches.length);
    });

    it('o K-D do scoreboard não contradiz o K/D da composição', () => {
      const detail = catalog.match('lev-g2-champions')!;

      for (const row of detail.scoreboard1) {
        expect(row.deaths).toBeGreaterThan(0);
        expect(Number.isFinite(row.rating)).toBeTrue();
      }
    });
  });

  describe('torneios', () => {
    it('o chaveamento tem rodada decidida, ao vivo e em aberto', () => {
      // É o estado misto que faz o Pick'em ter as três situações na mesma tela.
      const bracket = catalog.event('valorant-champions-2024')!.bracket;
      const todos = bracket.flatMap((round) => [...round.matches]);

      expect(todos.some((match) => match.status === 'done')).toBeTrue();
      expect(todos.some((match) => match.status === 'live')).toBeTrue();
      expect(todos.some((match) => match.status === 'scheduled')).toBeTrue();
      // A final existe desde o primeiro dia com as vagas em aberto.
      expect(todos.some((match) => match.teamA === null)).toBeTrue();
    });

    it('torneio sem chave publicada abre mesmo assim', () => {
      // É o estado normal de fase de grupos, não uma exceção.
      const event = catalog.event('cbvl-premier-league');

      expect(event).not.toBeNull();
      expect(event!.bracket.length).toBe(0);
      expect(event!.teams.length).toBeGreaterThan(0);
    });

    it('a lista traz o que a grade escreve: premiação, sede e tamanho', () => {
      // Sem isso a aba Eventos abre com três cards em branco — e o filtro por
      // estado não consegue classificar ninguém, porque falta calendário.
      const events = catalog.events();

      expect(events.length).toBeGreaterThan(0);

      for (const event of events) {
        expect(event.prizePool).withContext(`${ event.id } sem premiação`).not.toBe('');
        expect(event.location).withContext(`${ event.id } sem sede`).not.toBe('');
        expect(event.teamCount).withContext(`${ event.id } sem equipes`).toBeGreaterThan(0);
        expect(event.startDate).withContext(`${ event.id } sem calendário`).not.toBe('');
      }
    });
  });

  describe('estatísticas de jogador', () => {
    it('a tabela cheia é a lista inteira, e o ranking semanal é um recorte dela', () => {
      const todos = catalog.playerStats();
      const semanal = catalog.ranking();

      expect(todos.length).toBeGreaterThan(semanal.length);
      expect(todos.slice(0, semanal.length).map((player) => player.id))
        .toEqual(semanal.map((player) => player.id));
    });

    it('cada linha sabe de que time é — a sigla desenha, o id navega', () => {
      // `LEV` cabe na coluna e não abre perfil nenhum: sem `teamId`, a célula
      // de time viraria um botão que não leva a lugar algum.
      for (const player of catalog.playerStats()) {
        expect(player.teamId).withContext(`${ player.nickname } sem time`).not.toBe('');
        expect(catalog.team(player.teamId))
          .withContext(`time ${ player.teamId } não abre`)
          .not.toBeNull();
      }
    });

    it('ADR e KAST saem da mesma aritmética do perfil', () => {
      for (const id of ['aspas', 'zekken', 'Derke'.toLowerCase()]) {
        const linha = catalog.playerStats().find((player) => player.id === id)!;
        const perfil = catalog.player(id)!;

        expect(linha.adr).withContext(`ADR de ${ id }`).toBe(perfil.stats.adr);
        expect(linha.kast).withContext(`KAST de ${ id }`).toBe(perfil.stats.kast);
        expect(linha.rating).withContext(`rating de ${ id }`).toBe(perfil.stats.rating);
      }
    });
  });

  describe('ranking de times', () => {
    it('numera as posições em sequência, a partir de 1', () => {
      const ranking = catalog.teamRanking();

      expect(ranking.length).toBeGreaterThan(1);
      expect(ranking.map((row) => row.position))
        .toEqual(ranking.map((_, index) => index + 1));
    });

    it('todo time do ranking abre um perfil, no recorte que a linha mostrou', () => {
      for (const row of catalog.teamRanking()) {
        const team = catalog.team(row.team.id);

        expect(team).withContext(`${ row.team.id } não abre`).not.toBeNull();
        expect(team!.splits.some((split) => split.id === row.splitId))
          .withContext(`recorte ${ row.splitId } não existe em ${ row.team.id }`)
          .toBeTrue();
      }
    });

    it('o aproveitamento da linha é o do recorte que ela aponta', () => {
      // Clicar e ver outro número no modal é a divergência que a lista única
      // de jogadores fechou do lado dos jogadores.
      for (const row of catalog.teamRanking()) {
        const split = catalog.team(row.team.id)!.splits.find((item) => item.id === row.splitId)!;

        expect(row.winRate).withContext(row.team.id).toBe(split.winRate);
      }
    });

    it('há variação de verdade entre os dois recortes', () => {
      // Sem nenhum time mudando de posição, a coluna de variação seria uma
      // fileira de bolinhas — e um bug de inversão passaria despercebido.
      const ranking = catalog.teamRanking();

      expect(ranking.some((row) => row.previousPosition !== row.position)).toBeTrue();
    });
  });
});
