import { TRANSFERS } from '../data/transfers.fixture';
import { filterTransfers, TRANSFER_FILTERS } from './transfer.model';

describe('filterTransfers', () => {
  it('devolve tudo em "all"', () => {
    expect(filterTransfers(TRANSFERS, 'all').length).toBe(TRANSFERS.length);
  });

  it('separa por status', () => {
    for (const filter of TRANSFER_FILTERS.filter((f) => f !== 'all')) {
      expect(filterTransfers(TRANSFERS, filter).every((t) => t.status === filter)).toBeTrue();
    }
  });

  it('os três status particionam a lista completa', () => {
    const soma = TRANSFER_FILTERS
      .filter((f) => f !== 'all')
      .reduce((total, f) => total + filterTransfers(TRANSFERS, f).length, 0);

    expect(soma).toBe(TRANSFERS.length);
  });

  it('cai em "todos" com filtro desconhecido, em vez de esvaziar o carrossel', () => {
    expect(filterTransfers(TRANSFERS, 'nao-existe').length).toBe(TRANSFERS.length);
  });

  it('trata propriedade de prototype como filtro desconhecido', () => {
    // Mesma armadilha de `filterMatches`: lista fechada é a defesa, não o
    // lookup em objeto.
    for (const chave of ['constructor', '__proto__', 'toString', 'valueOf']) {
      expect(filterTransfers(TRANSFERS, chave).length).toBe(TRANSFERS.length);
    }
  });

  it('não devolve a mesma referência da fonte', () => {
    // Uma mutação acidental no resultado alteraria a fixture para todo mundo.
    const resultado: readonly unknown[] = filterTransfers(TRANSFERS, 'all');

    expect(resultado === TRANSFERS).toBeFalse();
  });
});
