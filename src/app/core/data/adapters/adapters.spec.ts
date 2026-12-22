import { toTeamRef, toTrophy } from './common.adapter';
import { toEventDetail } from './event.adapter';
import { toPlayerDetail } from './player.adapter';
import { toTeamDetail } from './team.adapter';

/**
 * Os adapters leem fixture hoje, e fixture não mente. Estes testes os
 * exercitam com o que a **API** vai mandar um dia: campo faltando, tipo
 * trocado, número impossível e caminho hostil. É o que mantém a validação
 * viva enquanto ela ainda não é necessária.
 */
describe('adapters', () => {
  describe('entrada degenerada', () => {
    it('nenhum adapter lança com lixo na entrada', () => {
      for (const entrada of [null, undefined, 42, 'texto', [], {}]) {
        expect(() => toPlayerDetail(entrada)).not.toThrow();
        expect(() => toTeamDetail(entrada)).not.toThrow();
        expect(() => toEventDetail(entrada)).not.toThrow();
        expect(() => toTeamRef(entrada)).not.toThrow();
      }
    });

    it('devolve null sem os campos que tornam a entidade endereçável', () => {
      // Sem `id` nenhum link funciona; sem nome não há o que pôr no cabeçalho.
      expect(toPlayerDetail({ nickname: 'aspas' })).toBeNull();
      expect(toPlayerDetail({ id: 'aspas' })).toBeNull();
      expect(toTeamDetail({ id: 'loud' })).toBeNull();
      expect(toEventDetail({ name: 'Champions' })).toBeNull();
    });
  });

  describe('toTeamRef', () => {
    it('recusa id que viraria caminho ou origem externa', () => {
      expect(toTeamRef({ id: '../../etc', name: 'x' })).toBeNull();
      expect(toTeamRef({ id: '//evil.example', name: 'x' })).toBeNull();
    });

    it('aceita logo vazio — o avatar cai nas iniciais', () => {
      // Metade dos times não tem arquivo em `assets/img/teams`; o fallback é o
      // caminho normal, não o excepcional.
      expect(toTeamRef({ id: 'drx', name: 'DRX', logo: '../x' })).toEqual({
        id: 'drx',
        name: 'DRX',
        logo: '',
      });
    });
  });

  describe('toTrophy', () => {
    it('prende o ano à janela em que Valorant existe', () => {
      expect(toTrophy({ id: 't', event: 'E', year: 1200 })?.year).toBe(2020);
      expect(toTrophy({ id: 't', event: 'E', year: NaN })?.year).toBe(2020);
    });

    it('tipo desconhecido vira campeão, e não quebra a prateleira', () => {
      expect(toTrophy({ id: 't', event: 'E', kind: 'constructor' })?.kind).toBe('champion');
    });
  });

  describe('toPlayerDetail', () => {
    it('prende as estatísticas ao que o jogo permite', () => {
      // KPR 40 não é jogador excepcional, é dado corrompido — e contaminaria
      // qualquer média calculada em cima.
      const player = toPlayerDetail({
        id: 'aspas',
        nickname: 'aspas',
        stats: { rating: 99, dpr: -5, kast: 450, impact: NaN, adr: 10_000, kpr: 40 },
      });

      expect(player?.stats.rating).toBe(3);
      expect(player?.stats.dpr).toBe(0);
      expect(player?.stats.kast).toBe(100);
      expect(player?.stats.impact).toBe(0);
      expect(player?.stats.adr).toBe(400);
    });

    it('`to` ausente na carreira é o time atual, e não ano zero', () => {
      const player = toPlayerDetail({
        id: 'aspas',
        nickname: 'aspas',
        career: [{ team: { id: 'loud', name: 'LOUD' }, from: 2021 }],
      });

      expect(player?.career[0].to).toBeNull();
    });

    it('não deixa uma passagem terminar antes de começar', () => {
      const player = toPlayerDetail({
        id: 'aspas',
        nickname: 'aspas',
        career: [{ team: { id: 'loud', name: 'LOUD' }, from: 2023, to: 2019 }],
      });

      expect(player?.career[0].to).toBe(2023);
    });

    it('descarta a entrada de carreira sem time em vez de deixar buraco', () => {
      const player = toPlayerDetail({
        id: 'aspas',
        nickname: 'aspas',
        career: [{ from: 2021 }, { team: { id: 'loud', name: 'LOUD' }, from: 2022 }],
      });

      expect(player?.career.length).toBe(1);
    });
  });

  describe('toTeamDetail', () => {
    it('não deixa o pico ser pior que a posição atual', () => {
      // Ranking melhor é número menor; "#4 · pico #9" faria a tela virar a
      // fonte do erro em vez do dado.
      const team = toTeamDetail({
        id: 'loud',
        name: 'LOUD',
        splits: [{ id: '2026-s1', worldRank: 4, peakRank: 9 }],
      });

      expect(team?.splits[0].peakRank).toBe(4);
    });

    it('ordena os splits do mais recente para o mais antigo', () => {
      // É o primeiro que o dropdown abre; depender da ordem da origem faria a
      // tela abrir em 2023 quando a API mudasse de humor.
      const team = toTeamDetail({
        id: 'loud',
        name: 'LOUD',
        splits: [
          { id: '2024-s1', year: 2024 },
          { id: '2026-s1', year: 2026 },
          { id: '2025-s2', year: 2025 },
        ],
      });

      expect(team?.splits.map((split) => split.year)).toEqual([2026, 2025, 2024]);
    });
  });

  describe('toEventDetail', () => {
    it('recusa vencedor que não é nenhum dos dois lados', () => {
      // Aceitá-lo faria o Pick'em pontuar contra um time que não jogou.
      const event = toEventDetail({
        id: 'champions',
        name: 'Champions',
        bracket: [
          {
            id: 'final',
            matches: [
              {
                id: 'f1',
                teamA: { id: 'loud', name: 'LOUD' },
                teamB: { id: 'sentinels', name: 'SEN' },
                winnerId: 'g2-esports',
              },
            ],
          },
        ],
      });

      expect(event?.bracket[0].matches[0].winnerId).toBeNull();
    });

    it('confronto decidido não continua agendado', () => {
      // Seria uma casa aberta para palpite com o resultado já na tela.
      const event = toEventDetail({
        id: 'champions',
        name: 'Champions',
        bracket: [
          {
            id: 'final',
            matches: [
              {
                id: 'f1',
                teamA: { id: 'loud', name: 'LOUD' },
                teamB: { id: 'sentinels', name: 'SEN' },
                winnerId: 'loud',
                status: 'scheduled',
              },
            ],
          },
        ],
      });

      expect(event?.bracket[0].matches[0].status).toBe('done');
    });

    it('descarta rodada sem confronto, que deixaria coluna vazia na chave', () => {
      const event = toEventDetail({
        id: 'champions',
        name: 'Champions',
        bracket: [{ id: 'vazia', matches: [] }],
      });

      expect(event?.bracket.length).toBe(0);
    });

    it('colocação ausente é "ainda vivo", e não 0º lugar', () => {
      const event = toEventDetail({
        id: 'champions',
        name: 'Champions',
        teams: [{ id: 'loud', name: 'LOUD' }],
      });

      expect(event?.teams[0].placement).toBeNull();
    });

    it('seção desconhecida cai na chave superior, e não numa coluna fantasma', () => {
      const event = toEventDetail({
        id: 'champions',
        name: 'Champions',
        bracket: [
          { id: 'r1', section: 'constructor', matches: [{ id: 'm1' }] },
        ],
      });

      expect(event?.bracket[0].section).toBe('upper');
    });

    describe('quadro de posições', () => {
      const withStandings = (rows: unknown[]) =>
        toEventDetail({ id: 'champions', name: 'Champions', standings: rows });

      it('ordena por posição, e não pela ordem que a origem mandou', () => {
        // Depender da ordem recebida faria a tabela abrir com o lanterna no
        // topo no dia em que a API mudasse de humor.
        const event = withStandings([
          { team: { id: 'g2-esports', name: 'G2' }, position: 3 },
          { team: { id: 'loud', name: 'LOUD' }, position: 1 },
          { team: { id: 'sentinels', name: 'SEN' }, position: 2 },
        ]);

        expect(event?.standings.map((row) => row.team.id))
          .toEqual(['loud', 'sentinels', 'g2-esports']);
      });

      it('preserva o sinal do saldo de rounds', () => {
        // Travar em zero viraria todo time ruim num time equilibrado.
        const event = withStandings([
          { team: { id: 'loud', name: 'LOUD' }, position: 1, roundDiff: -47 },
        ]);

        expect(event?.standings[0].roundDiff).toBe(-47);
      });

      it('posição anterior ausente fica nula, e não zero', () => {
        const event = withStandings([{ team: { id: 'loud', name: 'LOUD' }, position: 1 }]);

        expect(event?.standings[0].previousPosition).toBeNull();
      });

      it('descarta linha sem time e entrada de forma fora da lista fechada', () => {
        const event = withStandings([
          { position: 1 },
          {
            team: { id: 'loud', name: 'LOUD' },
            position: 2,
            form: ['win', 'empate', 'loss', null, 'win', 'win', 'win'],
          },
        ]);

        expect(event?.standings.length).toBe(1);
        // Sobram as entradas válidas, cortadas em cinco badges.
        expect(event?.standings[0].form).toEqual(['win', 'loss', 'win', 'win', 'win']);
      });

      it('qualificação só é verdadeira quando vem booleana', () => {
        const event = withStandings([
          { team: { id: 'loud', name: 'LOUD' }, position: 1, qualified: 'sim' },
        ]);

        expect(event?.standings[0].qualified).toBeFalse();
      });
    });

    describe('líderes', () => {
      it('exige jogador, nick e time, e ordena por rating', () => {
        const event = toEventDetail({
          id: 'champions',
          name: 'Champions',
          leaders: [
            { playerId: 'tex', nickname: 'tex', team: { id: 'leviatan', name: 'LEV' }, rating: 1.02 },
            { playerId: 'aspas', nickname: 'aspas', team: { id: 'leviatan', name: 'LEV' }, rating: 1.31 },
            { playerId: 'sem-time', nickname: 'ninguém' },
          ],
        });

        expect(event?.leaders.map((leader) => leader.playerId)).toEqual(['aspas', 'tex']);
      });
    });
  });
});
