import {
  eventStatus,
  IBracketMatch,
  IEventDetail,
  IStandingRow,
  isKnownDate,
  isPickable,
  isValidPick,
  pickedChampion,
  positionMove,
  sanitizePicks,
  scorePickem,
} from './event.model';
import { ITeamRef } from './team.model';

const LOUD: ITeamRef = { id: 'loud', name: 'LOUD', logo: 'loud' };
const SEN: ITeamRef = { id: 'sentinels', name: 'Sentinels', logo: 'sentinels' };
const G2: ITeamRef = { id: 'g2-esports', name: 'G2 Esports', logo: 'g2-esports' };

const match = (over: Partial<IBracketMatch> & { id: string }): IBracketMatch => ({
  matchId: null,
  teamA: LOUD,
  teamB: SEN,
  scoreA: 0,
  scoreB: 0,
  winnerId: null,
  status: 'scheduled',
  date: '',
  ...over,
});

const EVENT: IEventDetail = {
  id: 'champions',
  name: 'Champions',
  logo: 'champions',
  prizePool: '—',
  location: '—',
  region: '—',
  format: '—',
  startDate: '',
  endDate: '',
  teams: [],
  bracket: [
    {
      id: 'semis',
      label: 'Semis',
      section: 'upper',
      matches: [
        match({ id: 'sf-1', winnerId: 'loud', status: 'done' }),
        match({ id: 'sf-2', status: 'live' }),
      ],
    },
    {
      id: 'final',
      label: 'Final',
      section: 'final',
      matches: [
        match({ id: 'final-1', teamA: null, teamB: null }),
        match({ id: 'third', teamA: LOUD, teamB: G2 }),
      ],
    },
  ],
  standings: [],
  leaders: [],
};

const standing = (over: Partial<IStandingRow>): IStandingRow => ({
  team: LOUD,
  position: 1,
  previousPosition: 1,
  wins: 0,
  losses: 0,
  mapWins: 0,
  mapLosses: 0,
  roundDiff: 0,
  form: [],
  qualified: false,
  ...over,
});

describe('event.model — Pick\'em', () => {
  describe('isPickable', () => {
    it('só aceita palpite em confronto agendado e com os dois lados', () => {
      expect(isPickable(match({ id: 'a' }))).toBeTrue();
      expect(isPickable(match({ id: 'b', status: 'live' }))).toBeFalse();
      expect(isPickable(match({ id: 'c', status: 'done' }))).toBeFalse();
      // A final existe antes dos classificados; sem os dois lados não há o que
      // escolher.
      expect(isPickable(match({ id: 'd', teamA: null }))).toBeFalse();
    });
  });

  describe('isValidPick', () => {
    it('recusa time que não está no confronto', () => {
      const confronto = match({ id: 'a' });

      expect(isValidPick(confronto, 'loud')).toBeTrue();
      expect(isValidPick(confronto, 'sentinels')).toBeTrue();
      expect(isValidPick(confronto, 'g2-esports')).toBeFalse();
      expect(isValidPick(confronto, '__proto__')).toBeFalse();
    });
  });

  describe('sanitizePicks', () => {
    it('descarta palpite órfão, forjado ou de time que não joga', () => {
      // O palpite sobrevive em `localStorage`, que federado é o do Host e
      // aceita escrita de qualquer script da página. Validar na leitura é o
      // que impede um valor forjado de virar rótulo ou acerto no placar.
      const clean = sanitizePicks(EVENT, {
        'sf-1': 'loud',
        'nao-existe': 'loud',
        'sf-2': 'g2-esports',
        third: 'g2-esports',
      });

      expect(clean).toEqual({ 'sf-1': 'loud', third: 'g2-esports' });
    });

    it('não deixa chave de prototype atravessar', () => {
      // `JSON.parse` é o vetor real: é por ele que o palpite volta do
      // `localStorage`, e **ele sim** cria uma propriedade própria chamada
      // `__proto__` — diferente de um literal `{ __proto__: ... }`, que só
      // troca o protótipo e não deixa chave nenhuma.
      const forjado = JSON.parse('{"__proto__":"loud","sf-1":"loud"}') as Record<string, string>;

      expect(Object.hasOwn(forjado, '__proto__')).toBeTrue();

      const clean = sanitizePicks(EVENT, forjado);

      // Sobrevive só o palpite que casa com um confronto real; `__proto__`
      // não é id de confronto e some na primeira peneira.
      expect(clean).toEqual({ 'sf-1': 'loud' });
      expect(Object.hasOwn(clean, '__proto__')).toBeFalse();
    });

    it('devolve objeto vazio para palpite vazio', () => {
      expect(sanitizePicks(EVENT, {})).toEqual({});
    });
  });

  describe('scorePickem', () => {
    it('não conta palpite pendente como erro', () => {
      // Quem palpita cedo começaria em 0 de 4 e só poderia subir — o placar
      // puniria exatamente o comportamento que o Pick'em quer.
      const score = scorePickem(EVENT, { 'sf-1': 'loud', third: 'loud' });

      expect(score.correct).toBe(1);
      expect(score.decided).toBe(1);
      expect(score.picked).toBe(2);
    });

    it('conta o palpite errado só depois de decidido', () => {
      const score = scorePickem(EVENT, { 'sf-1': 'sentinels' });

      expect(score.correct).toBe(0);
      expect(score.decided).toBe(1);
    });

    it('conta quantos confrontos ainda aceitam palpite', () => {
      // `third` é o único agendado com os dois lados: `sf-1` terminou, `sf-2`
      // está ao vivo e a final ainda não tem classificados.
      expect(scorePickem(EVENT, {}).open).toBe(1);
    });
  });

  describe('pickedChampion', () => {
    it('lê o palpite do **último** confronto da rodada da decisão', () => {
      // `third` é o último confronto da rodada marcada como `final` — é ele
      // que decide o título neste fixture de teste.
      expect(pickedChampion(EVENT, { third: 'g2-esports' })).toEqual(G2);
    });

    it('ignora palpite em time que não está na decisão', () => {
      // O palpite vem do `localStorage`, que federado é o do Host: um id
      // forjado não pode virar nome e logo no resumo do campeão.
      expect(pickedChampion(EVENT, { third: 'sentinels' })).toBeNull();
      expect(pickedChampion(EVENT, { third: '__proto__' })).toBeNull();
    });

    it('devolve nulo sem palpite na decisão', () => {
      expect(pickedChampion(EVENT, { 'sf-1': 'loud' })).toBeNull();
    });

    it('devolve nulo em torneio sem chaveamento', () => {
      expect(pickedChampion({ ...EVENT, bracket: [] }, {})).toBeNull();
    });
  });
});

describe('event.model — quadro de posições', () => {
  describe('positionMove', () => {
    it('subir é **diminuir** o número da posição', () => {
      // A inversão aqui é o erro clássico da coluna de variação, e ele passa
      // despercebido: a seta continua aparecendo, só aponta para o lado errado.
      expect(positionMove(standing({ position: 1, previousPosition: 3 })))
        .toEqual({ direction: 'up', amount: 2 });

      expect(positionMove(standing({ position: 5, previousPosition: 2 })))
        .toEqual({ direction: 'down', amount: 3 });
    });

    it('mesma posição não é variação', () => {
      expect(positionMove(standing({ position: 4, previousPosition: 4 })))
        .toEqual({ direction: 'same', amount: 0 });
    });

    it('sem rodada anterior não inventa seta', () => {
      // Tratar ausência como zero desenharia `▲ +N` gigante para todo time na
      // primeira rodada do torneio.
      expect(positionMove(standing({ position: 2, previousPosition: null })))
        .toEqual({ direction: 'new', amount: 0 });
    });

    it('aceita qualquer linha com as duas posições, e não só o quadro do torneio', () => {
      // O Global Ranking de times desenha a mesma seta a partir de outro tipo.
      // Duplicar a conta lá é como a inversão entraria pela porta dos fundos.
      expect(positionMove({ position: 3, previousPosition: 7 }))
        .toEqual({ direction: 'up', amount: 4 });
    });
  });
});

describe('event.model — estado do torneio', () => {
  const at = (iso: string): Date => new Date(iso);

  it('antes da data de início o torneio é "em breve"', () => {
    expect(eventStatus({ startDate: '2026-08-01', endDate: '2026-08-25' }, at('2026-07-31T23:00')))
      .toBe('upcoming');
  });

  it('entre início e fim o torneio está em andamento', () => {
    expect(eventStatus({ startDate: '2026-08-01', endDate: '2026-08-25' }, at('2026-08-10T12:00')))
      .toBe('live');
  });

  it('o dia do encerramento ainda conta como em andamento', () => {
    // `endDate` é um **dia**, não um instante: `2026-08-25` vira meia-noite, e
    // comparar direto marcaria o torneio como encerrado durante a final.
    expect(eventStatus({ startDate: '2026-08-01', endDate: '2026-08-25' }, at('2026-08-25T21:00')))
      .toBe('live');
  });

  it('passado o último dia, finalizado', () => {
    expect(eventStatus({ startDate: '2026-08-01', endDate: '2026-08-25' }, at('2026-08-27T09:00')))
      .toBe('finished');
  });

  it('data sem hora é meia-noite **local**, e não UTC', () => {
    // `new Date('2026-08-25')` é meia-noite em UTC pela especificação; o resto
    // do remote produz hora local. Misturados, um torneio que termina no dia 25
    // vira "Finalizado" às 21h do dia 24 para quem lê de Fortaleza — três horas
    // de final no ar com o card dizendo que acabou.
    expect(eventStatus({ startDate: '2026-08-01', endDate: '2026-08-25' }, at('2026-08-25T23:30')))
      .toBe('live');
    expect(eventStatus({ startDate: '2026-08-01', endDate: '2026-08-25' }, at('2026-08-26T00:30')))
      .toBe('finished');
  });

  it('sem calendário publicado o torneio conta como em andamento', () => {
    // É o único estado que não afirma nada: "finalizado" diria que acabou e
    // "em breve" diria que não começou, e nenhum dos dois se sabe. Degrada, e
    // não some da lista — mesma política do `:filter` desconhecido.
    expect(eventStatus({ startDate: '', endDate: '' }, at('2026-08-10T12:00'))).toBe('live');
  });

  it('data que o `Date` não entende vale o mesmo que data ausente', () => {
    expect(eventStatus({ startDate: 'ontem', endDate: 'nunca' }, at('2026-08-10T12:00')))
      .toBe('live');
  });

  it('datas invertidas na origem não anunciam um torneio futuro como ao vivo', () => {
    expect(eventStatus({ startDate: '2027-01-01', endDate: '2020-01-01' }, at('2026-08-10T12:00')))
      .toBe('finished');
  });
});

describe('event.model — isKnownDate', () => {
  const at = (iso: string): Date => new Date(iso);

  it('reconhece as duas formas que o remote produz', () => {
    expect(isKnownDate('2026-08-25')).toBeTrue();
    expect(isKnownDate('2026-08-25T19:00')).toBeTrue();
    expect(isKnownDate(new Date('2026-08-25T19:00').toISOString())).toBeTrue();
  });

  it('data ausente ou ilegível é calendário desconhecido', () => {
    // O card escreve o período a partir disto. Checar só `=== ''` deixava uma
    // data corrompida virar `-- – --` ocupando a linha inteira — ao lado de um
    // badge que, por `eventStatus`, já tinha concluído que não há calendário.
    for (const hostil of ['', 'em breve', '2026-13-45', 'Invalid Date', '<script>']) {
      expect(isKnownDate(hostil)).withContext(`data ${ hostil }`).toBeFalse();
    }
  });

  it('responde a mesma coisa que `eventStatus` sobre o mesmo calendário', () => {
    // Uma pergunta só, nos dois lugares: é o que impede o período e o estado
    // do mesmo card de discordarem sobre o torneio ter calendário.
    for (const hostil of ['', 'em breve', '2026-13-45']) {
      expect(eventStatus({ startDate: hostil, endDate: hostil }, at('2026-08-10T12:00')))
        .withContext(`data ${ hostil }`)
        .toBe('live');
    }
  });
});
