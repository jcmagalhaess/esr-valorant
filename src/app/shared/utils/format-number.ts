/**
 * Formatação de número por idioma, com os formatadores **memoizados**.
 *
 * Existe para fechar o `toFixed(2)` espalhado por card, tabela e perfil.
 * `toFixed` escreve `1.31` em qualquer idioma, e em `pt-BR` e `es` o separador
 * decimal é vírgula: `1,31`. O erro não quebra nada — ele só faz a tela parecer
 * traduzida por máquina, que é pior de achar do que um texto errado.
 *
 * **Memoizar não é otimização prematura.** A tabela de Statistics renderiza até
 * cem linhas × cinco colunas numéricas; um `new Intl.NumberFormat(...)` por
 * célula é quinhentas construções por render, e construir um formatador é a
 * parte cara do `Intl` — formatar depois é barato. O cache é por
 * `locale|opções`, que é o que define o formatador.
 *
 * Funções puras, recebendo a tag do `Intl` por parâmetro em vez de lerem o
 * serviço: dá para testar `pt-BR` e `en` lado a lado sem montar um `TestBed`, e
 * a dependência do idioma fica visível na chamada — a mesma escolha de
 * `format-date.ts`.
 */

const CACHE = new Map<string, Intl.NumberFormat>();

/**
 * Teto do cache.
 *
 * São três idiomas × meia dúzia de formatos; o teto existe para o caso de
 * alguém passar uma tag vinda de dado e transformar o `Map` num vazamento lento.
 * Estourado, o cache é limpo inteiro — recriar seis formatadores é mais barato
 * que manter uma política LRU para um problema que não existe.
 */
const MAX_FORMATTERS = 64;

function formatter(locale: string, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = `${ locale }|${ JSON.stringify(options) }`;
  const cached = CACHE.get(key);

  if (cached !== undefined) return cached;

  let next: Intl.NumberFormat;

  try {
    next = new Intl.NumberFormat(locale, options);
  } catch {
    // Tag inválida faz o `Intl` lançar `RangeError`, e dentro de um `computed`
    // isso derruba o render da tabela inteira por causa de uma célula. O
    // fallback usa o idioma do ambiente: um separador possivelmente errado,
    // mas a tela de pé.
    next = new Intl.NumberFormat(undefined, options);
  }

  if (CACHE.size >= MAX_FORMATTERS) CACHE.clear();

  CACHE.set(key, next);

  return next;
}

/** `NaN` e `Infinity` viram marcador, e não `NaN` escrito na célula. */
function guard(value: number): boolean {
  return Number.isFinite(value);
}

const INVALID = '--';

/**
 * `1.31` / `1,31`. O rating, o K/D, o DPR — tudo que tem casa decimal.
 *
 * `minimumFractionDigits` junto com `maximumFractionDigits`: sem o mínimo,
 * `1.30` sai como `1.3` e a coluna perde o alinhamento que `tabular-nums` dá.
 */
export function formatDecimal(value: number, locale: string, digits = 2): string {
  if (!guard(value)) return INVALID;

  return formatter(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

/**
 * `243`, `1,250` / `1.250`. ACS, ADR, rounds, contagens.
 *
 * Passa pelo `Intl` mesmo parecendo desnecessário: acima de mil o separador de
 * milhar muda de idioma, e `${ value }` escreveria `1250` em todos.
 */
export function formatInteger(value: number, locale: string): string {
  if (!guard(value)) return INVALID;

  return formatter(locale, { maximumFractionDigits: 0 }).format(value);
}

/**
 * `55%` / `55 %`. Recebe **pontos percentuais** (55), e não a fração (0.55).
 *
 * O dado do remote já vem em pontos — `winRate: 71`, `kast: 74` —, e dividir
 * por 100 em cada chamador é exatamente o tipo de conta que uma tela esquece.
 *
 * `style: 'percent'` e não `${ value }%`: em `es-ES` o espaço antes do sinal é
 * a convenção, e escrever o `%` colado delata a tradução. O lado ruim é real e
 * está reportado — `55 %` é mais largo que `55%` numa coluna de largura fixa.
 */
export function formatPercent(value: number, locale: string, digits = 0): string {
  if (!guard(value)) return INVALID;

  return formatter(locale, {
    style: 'percent',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value / 100);
}

/**
 * `+64`, `-19`, `0`. O saldo de rounds e a diferença de abates.
 *
 * O sinal é a informação aqui: numa coluna em que metade dos times é negativa,
 * `64` e `+64` leem diferente. `signDisplay: 'exceptZero'` é o que mantém o
 * zero sem sinal — `+0` pareceria saldo positivo.
 */
export function formatSigned(value: number, locale: string): string {
  if (!guard(value)) return INVALID;

  return formatter(locale, {
    maximumFractionDigits: 0,
    signDisplay: 'exceptZero',
  }).format(value);
}

/** Só para o teste: o cache é global e sobrevive entre specs. */
export function clearNumberFormatters(): void {
  CACHE.clear();
}
