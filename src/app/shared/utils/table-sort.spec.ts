import { ariaSortOf, ISortColumn, ISortState, nextSortState, sortFactor } from './table-sort';

type Key = 'nickname' | 'rating';

const NICKNAME: ISortColumn<Key> = { key: 'nickname', labelKey: 'statistics.columns.player', numeric: false };
const RATING: ISortColumn<Key> = { key: 'rating', labelKey: 'glossary.ratingShort', numeric: true };

const state = (key: Key, direction: 'asc' | 'desc'): ISortState<Key> => ({ key, direction });

describe('table-sort', () => {
  describe('nextSortState', () => {
    it('clicar na coluna já ordenada inverte o sentido', () => {
      expect(nextSortState(state('rating', 'desc'), RATING)).toEqual(state('rating', 'asc'));
      expect(nextSortState(state('rating', 'asc'), RATING)).toEqual(state('rating', 'desc'));
    });

    it('coluna numérica nova começa decrescente', () => {
      // Ninguém abre um ranking para ver o pior.
      expect(nextSortState(state('nickname', 'asc'), RATING)).toEqual(state('rating', 'desc'));
    });

    it('coluna de texto nova começa crescente', () => {
      // É a ordem alfabética que se espera de uma coluna de nomes.
      expect(nextSortState(state('rating', 'desc'), NICKNAME)).toEqual(state('nickname', 'asc'));
    });
  });

  describe('ariaSortOf', () => {
    it('só a coluna ordenada é anunciada', () => {
      // A setinha ao lado do rótulo é invisível para quem ouve a tabela: é o
      // `aria-sort` que faz a coluna ser lida como "ordenada, decrescente".
      expect(ariaSortOf(state('rating', 'desc'), RATING)).toBe('descending');
      expect(ariaSortOf(state('rating', 'asc'), RATING)).toBe('ascending');
      expect(ariaSortOf(state('rating', 'desc'), NICKNAME)).toBe('none');
    });
  });

  describe('sortFactor', () => {
    it('inverte o comparador decrescente, e só ele', () => {
      // Os comparadores das telas são escritos num sentido só; se este fator
      // trocasse, toda coluna ordenaria ao contrário de uma vez — e a seta
      // continuaria apontando para o lado "certo".
      expect(sortFactor('desc')).toBe(1);
      expect(sortFactor('asc')).toBe(-1);
    });
  });
});
