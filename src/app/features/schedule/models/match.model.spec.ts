import { MATCHES } from '../data/schedule.fixture';
import { filterMatches, MATCH_FILTERS } from './match.model';

describe('filterMatches', () => {
  it('devolve tudo em "all"', () => {
    expect(filterMatches(MATCHES, 'all')).toEqual(MATCHES);
  });

  it('separa por estado da partida', () => {
    expect(filterMatches(MATCHES, 'live-now').every((m) => m.status === 'live')).toBeTrue();
    expect(filterMatches(MATCHES, 'results').every((m) => m.status === 'finished')).toBeTrue();
    expect(filterMatches(MATCHES, 'upcoming').every((m) => m.status === 'upcoming')).toBeTrue();
  });

  it('as abas por estado particionam a lista completa', () => {
    const soma = MATCH_FILTERS
      .filter((f) => f !== 'all')
      .reduce((total, f) => total + filterMatches(MATCHES, f).length, 0);

    expect(soma).toBe(MATCHES.length);
  });

  it('cai em "todas" quando o filtro da URL é desconhecido, em vez de esvaziar a tela', () => {
    expect(filterMatches(MATCHES, 'nao-existe')).toEqual(MATCHES);
  });

  it('trata propriedade de prototype como filtro desconhecido', () => {
    // Regressão: a versão anterior indexava `BY_FILTER` direto com o valor da
    // rota. `/schedule/constructor` devolvia lista vazia em vez de "todas".
    for (const chave of ['constructor', 'toString', '__proto__', 'valueOf', 'hasOwnProperty']) {
      expect(filterMatches(MATCHES, chave)).toEqual(MATCHES);
    }
  });
});
