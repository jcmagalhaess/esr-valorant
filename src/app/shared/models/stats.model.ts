import { formatDecimal, formatInteger, formatPercent } from '../utils/format-number';
import { clamp } from '../utils/guards';

/**
 * As seis estatísticas da coluna do perfil, no vocabulário do HLTV.
 *
 * `dpr` (deaths per round) é a única em que **menor é melhor**. Guardar isso
 * no modelo, e não no componente, é o que impede a barra de desenhar um
 * jogador que morre pouco como se fosse ruim.
 */
export interface IPlayerStats {
  /** Rating 2.1. */
  rating: number;
  /** Deaths per round. Menor é melhor. */
  dpr: number;
  /** Kill, Assist, Survive, Trade — percentual inteiro. */
  kast: number;
  impact: number;
  /** Average damage per round. */
  adr: number;
  /** Kills per round. */
  kpr: number;
}

export type StatKey = keyof IPlayerStats;

interface IStatScale {
  /** Chave do dicionário. As seis são glossário: mesmo texto nos três idiomas. */
  labelKey: string;
  /** Piso e teto da faixa competitiva, não do valor possível. */
  min: number;
  max: number;
  /** Menor é melhor — a barra enche ao contrário. */
  inverted?: boolean;
  /**
   * Recebe o idioma porque o separador decimal é dele: `1.24` em inglês,
   * `1,24` em português e espanhol. Era `toFixed(2)`, que escreve ponto em
   * qualquer idioma.
   */
  format: (value: number, locale: string) => string;
}

/**
 * Faixas de referência, não limites absolutos.
 *
 * Uma barra que fosse de 0 ao máximo teórico deixaria todo profissional entre
 * 55% e 65% e a coluna inteira viraria um bloco uniforme — o que não ajuda a
 * comparar ninguém. O piso é o que um titular ruim entrega e o teto é o que um
 * top 5 entrega, então a barra usa a largura toda para a diferença que
 * interessa. Valor fora da faixa satura em 0% ou 100% em vez de vazar do
 * trilho.
 *
 * Os números são de Valorant, não de CS: ADR gira em torno de 130–160 e KAST
 * é mais alto por causa do assist de utilitário.
 */
const SCALES: Record<StatKey, IStatScale> = {
  rating: {
    labelKey: 'glossary.rating',
    min: 0.7,
    max: 1.4,
    format: (v, locale) => formatDecimal(v, locale),
  },
  dpr: {
    labelKey: 'glossary.dpr',
    min: 0.5,
    max: 0.85,
    inverted: true,
    format: (v, locale) => formatDecimal(v, locale),
  },
  kast: {
    labelKey: 'glossary.kast',
    min: 60,
    max: 82,
    format: (v, locale) => formatPercent(v, locale),
  },
  impact: {
    labelKey: 'glossary.impact',
    min: 0.7,
    max: 1.5,
    format: (v, locale) => formatDecimal(v, locale),
  },
  adr: {
    labelKey: 'glossary.adr',
    min: 110,
    max: 175,
    format: (v, locale) => formatInteger(Math.round(v), locale),
  },
  kpr: {
    labelKey: 'glossary.kpr',
    min: 0.55,
    max: 0.95,
    format: (v, locale) => formatDecimal(v, locale),
  },
};

/** Ordem da coluna, igual à do HLTV. Fixa: é o que torna dois perfis comparáveis de relance. */
export const STAT_ORDER: readonly StatKey[] = ['rating', 'dpr', 'kast', 'impact', 'adr', 'kpr'];

export interface IStatBar {
  key: StatKey;
  /** Chave do dicionário; quem renderiza chama `t()`. Ver `IStatScale`. */
  labelKey: string;
  /** Já formatado, no idioma pedido — o template não decide casas decimais. */
  value: string;
  /** 0 a 100. Percentual, e não fração, porque é direto para `width: %`. */
  fill: number;
  /** Para o `aria-label` dizer o que uma barra cheia significa. */
  inverted: boolean;
}

export function toStatBar(key: StatKey, value: number, locale: string): IStatBar {
  const scale = SCALES[key];
  const span = scale.max - scale.min;

  // `span` zero só aconteceria com escala mal configurada, mas uma divisão por
  // zero aqui vira `NaN` e some da tela como barra invisível — caro de achar.
  const ratio = span === 0 ? 0 : (value - scale.min) / span;
  const normalized = scale.inverted ? 1 - ratio : ratio;

  return {
    key,
    labelKey: scale.labelKey,
    value: scale.format(value, locale),
    fill: clamp(normalized, 0, 1) * 100,
    inverted: scale.inverted ?? false,
  };
}

export function toStatBars(stats: IPlayerStats, locale: string): IStatBar[] {
  return STAT_ORDER.map((key) => toStatBar(key, stats[key], locale));
}
