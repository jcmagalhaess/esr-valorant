import { asArray, asId, asNumber, asOneOf, asString, clamp, get } from './guards';

describe('guards', () => {
  describe('get', () => {
    it('não alcança o prototype', () => {
      // `'constructor' in {}` é `true` e devolve uma função — truthy, que
      // passaria por campo preenchido e viraria rótulo na tela. É a mesma
      // armadilha que `filterMatches` já fecha no modelo de partida.
      expect(get({}, 'constructor')).toBeUndefined();
      expect(get({}, 'toString')).toBeUndefined();
      expect(get({}, '__proto__')).toBeUndefined();
    });

    it('devolve undefined para o que não é objeto', () => {
      expect(get(null, 'id')).toBeUndefined();
      expect(get('texto', 'length')).toBeUndefined();
      expect(get(undefined, 'id')).toBeUndefined();
    });

    it('lê propriedade própria', () => {
      expect(get({ id: 'loud' }, 'id')).toBe('loud');
    });
  });

  describe('asNumber', () => {
    it('recusa NaN e Infinity, que são number', () => {
      // `width: NaN%` some da tela sem erro no console.
      expect(asNumber(NaN, 7)).toBe(7);
      expect(asNumber(Infinity, 7)).toBe(7);
      expect(asNumber(-Infinity, 7)).toBe(7);
    });

    it('recusa número em string — JSON frouxo não vira número calado', () => {
      expect(asNumber('12', 0)).toBe(0);
    });

    it('aceita zero e negativo', () => {
      expect(asNumber(0, 9)).toBe(0);
      expect(asNumber(-3, 9)).toBe(-3);
    });
  });

  describe('asString / asOneOf / clamp', () => {
    it('asString devolve o fallback para não-string', () => {
      expect(asString(12, 'x')).toBe('x');
      expect(asString(null, 'x')).toBe('x');
      expect(asString('ok', 'x')).toBe('ok');
    });

    it('asOneOf prende o valor à lista fechada', () => {
      expect(asOneOf('win', ['win', 'loss'] as const, 'loss')).toBe('win');
      expect(asOneOf('constructor', ['win', 'loss'] as const, 'loss')).toBe('loss');
      expect(asOneOf(null, ['win', 'loss'] as const, 'loss')).toBe('loss');
    });

    it('clamp segura nos dois extremos', () => {
      expect(clamp(5, 0, 1)).toBe(1);
      expect(clamp(-5, 0, 1)).toBe(0);
      expect(clamp(0.5, 0, 1)).toBe(0.5);
    });
  });

  describe('asArray', () => {
    it('descarta o que o map recusa, em vez de deixar buraco na lista', () => {
      const parsed = asArray([1, 'x', 2], (entry) =>
        typeof entry === 'number' ? entry : null
      );

      expect(parsed).toEqual([1, 2]);
    });

    it('devolve lista vazia para o que não é array', () => {
      expect(asArray(null, () => 1)).toEqual([]);
      expect(asArray({ length: 2 }, () => 1)).toEqual([]);
    });
  });

  describe('asId', () => {
    it('recusa o que não pode virar caminho nem segmento', () => {
      // O id vira `[src]` de imagem e segmento de URL. Recusar por construção
      // é o que mantém travessia de diretório e origem externa fora de lá.
      expect(asId('../../etc/passwd')).toBeNull();
      expect(asId('//evil.example')).toBeNull();
      expect(asId('data:text/html,x')).toBeNull();
      expect(asId('LOUD')).toBeNull();
      expect(asId('-comeca-com-hifen')).toBeNull();
      expect(asId('')).toBeNull();
      expect(asId(42)).toBeNull();
    });

    it('aceita a forma segura', () => {
      expect(asId('loud-gc')).toBe('loud-gc');
      expect(asId('g2-esports')).toBe('g2-esports');
      expect(asId('aspas')).toBe('aspas');
    });
  });
});
