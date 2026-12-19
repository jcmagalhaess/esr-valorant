import {
  IBracketMatch,
  IEventDetail,
  isPickable,
  isValidPick,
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
  startDate: '',
  endDate: '',
  teams: [],
  bracket: [
    {
      id: 'semis',
      label: 'Semis',
      matches: [
        match({ id: 'sf-1', winnerId: 'loud', status: 'done' }),
        match({ id: 'sf-2', status: 'live' }),
      ],
    },
    {
      id: 'final',
      label: 'Final',
      matches: [
        match({ id: 'final-1', teamA: null, teamB: null }),
        match({ id: 'third', teamA: LOUD, teamB: G2 }),
      ],
    },
  ],
};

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
});
