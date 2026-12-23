import { IPlayerStats, STAT_ORDER, toStatBar, toStatBars } from './stats.model';

const STATS: IPlayerStats = {
  rating: 1.05,
  dpr: 0.675,
  kast: 71,
  impact: 1.1,
  adr: 142.5,
  kpr: 0.75,
};

/** A tag do `Intl`, não o idioma da UI — ver `INTL_LOCALES`. */
const EN = 'en-GB';
const PT = 'pt-BR';

describe('stats.model', () => {
  it('entrega as seis barras na ordem do HLTV', () => {
    // A ordem é fixa de propósito: é ela que deixa dois perfis comparáveis de
    // relance, sem reler os rótulos.
    expect(toStatBars(STATS, EN).map((bar) => bar.key)).toEqual([...STAT_ORDER]);
    expect(STAT_ORDER.length).toBe(6);
  });

  it('enche a barra ao contrário quando menor é melhor', () => {
    // DPR é a única invertida. Morrer pouco precisa desenhar barra longa, ou a
    // coluna diz o oposto do que os números dizem.
    const bom = toStatBar('dpr', 0.55, EN);
    const ruim = toStatBar('dpr', 0.8, EN);

    expect(bom.fill).toBeGreaterThan(ruim.fill);
    expect(bom.inverted).toBeTrue();
    expect(toStatBar('rating', 1.3, EN).fill).toBeGreaterThan(toStatBar('rating', 0.8, EN).fill);
  });

  it('satura em vez de vazar do trilho', () => {
    // Valor fora da faixa competitiva existe — um jogo isolado de rating 2.1
    // daria 200% de largura e a barra passaria por cima do card vizinho.
    expect(toStatBar('rating', 9, EN).fill).toBe(100);
    expect(toStatBar('rating', -1, EN).fill).toBe(0);
    expect(toStatBar('dpr', 0, EN).fill).toBe(100);
    expect(toStatBar('dpr', 5, EN).fill).toBe(0);
  });

  it('formata cada estatística no seu feitio', () => {
    const bars = toStatBars(STATS, EN);
    const byKey = Object.fromEntries(bars.map((bar) => [bar.key, bar.value]));

    expect(byKey['rating']).toBe('1.05');
    expect(byKey['kast']).toBe('71%');
    expect(byKey['adr']).toBe('143');
    expect(byKey['kpr']).toBe('0.75');
  });

  it('o separador decimal acompanha o idioma', () => {
    // Era `toFixed(2)`, que escreve ponto em qualquer idioma — e a coluna de
    // rating saía `1,05`/`1.05` discordando do resto da tela em português.
    const byKey = Object.fromEntries(
      toStatBars(STATS, PT).map((bar) => [bar.key, bar.value])
    );

    expect(byKey['rating']).toBe('1,05');
    expect(byKey['kpr']).toBe('0,75');
    // Inteiro e percentual não têm separador decimal e continuam iguais.
    expect(byKey['adr']).toBe('143');
  });

  it('o rótulo é chave de dicionário, e não texto', () => {
    // Texto pronto aqui congelaria as seis barras no idioma do primeiro
    // carregamento: `SCALES` é constante de módulo, avaliada uma vez.
    expect(toStatBar('rating', 1, EN).labelKey).toBe('glossary.rating');
    expect(toStatBar('dpr', 1, EN).labelKey).toBe('glossary.dpr');
  });

  it('não devolve NaN para nenhuma entrada numérica', () => {
    // `width: NaN%` some da tela sem erro no console, e é caro de rastrear.
    for (const key of STAT_ORDER) {
      expect(Number.isFinite(toStatBar(key, 0, EN).fill)).toBeTrue();
      expect(Number.isFinite(toStatBar(key, 1_000, EN).fill)).toBeTrue();
    }
  });
});
