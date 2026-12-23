/**
 * Formatação de data e hora com idioma **e** fuso explícitos, sempre.
 *
 * Existe para que nenhum componente volte a chamar `toLocaleTimeString` sem
 * `timeZone`: sem o campo, o `Intl` usa o fuso do dispositivo, e aí a mesma
 * partida aparece 19:00 para quem abre em Fortaleza e 23:00 para quem abre em
 * Lisboa — enquanto o Host, logo acima, mostra o horário do fuso que a pessoa
 * escolheu. Duas horas na mesma tela, e a daqui sem saber que discorda.
 *
 * O idioma entrou pelo mesmo motivo do fuso. Antes havia um `const LOCALE =
 * 'en-GB'` fixo aqui dentro, e **toda** data do remote passava por ele: trocar
 * o idioma da tela deixava `21 Dec` intacto no meio de um texto em português.
 * Agora ele é parâmetro, e quem chama o pega de `I18nService.intlLocale()` —
 * que é `en-GB` para `en`, de propósito, para preservar `21 Dec` e as 24h em
 * vez do `Dec 21` / `7:00 PM` que `en` sozinho produziria.
 *
 * Funções puras, recebendo os dois por parâmetro em vez de lerem um serviço:
 * assim dá para testar o resultado em vários fusos e idiomas sem montar um
 * `TestBed`, e as duas dependências ficam visíveis na chamada.
 */

/**
 * O que aparece quando a data não dá para formatar.
 *
 * Mesma política do countdown: data inválida vira marcador, e não `Invalid
 * Date` escrito no card. Com data vinda de API isso deixa de ser hipótese.
 */
const INVALID = '--';

/** `2026-08-25`, sem hora. */
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Formatadores memoizados por `idioma|fuso|opções`.
 *
 * Construir um `Intl.DateTimeFormat` é a parte cara; formatar depois é barata.
 * A agenda formata duas datas por card e a aba de líderes uma por linha — sem
 * cache, é uma construção por célula a cada render. Mesma política de
 * `format-number.ts`.
 */
const CACHE = new Map<string, Intl.DateTimeFormat>();

const MAX_FORMATTERS = 64;

/**
 * Data sem hora é meia-noite **local**, e não UTC.
 *
 * Pela especificação, `new Date('2026-08-25')` é meia-noite em UTC, enquanto
 * `new Date('2026-08-25T00:00')` é meia-noite local. A diferença não é teórica:
 * com o relógio em `America/Fortaleza`, formatar `'2026-08-01'` sem esta
 * normalização escreve **31 Jul** no card — um dia antes do que a origem disse.
 *
 * A regra mora aqui, e não em quem chama, porque esta é a porta única de
 * formatação do remote: `eventStatus` tinha a mesma normalização do lado da
 * **comparação**, e tê-la só de um lado fazia o período escrito no card
 * discordar do badge de estado logo ao lado dele.
 */
export function normalizeIso(iso: string): string {
  return DATE_ONLY.test(iso) ? `${ iso }T00:00` : iso;
}

function formatter(
  locale: string,
  timeZone: string,
  options: Intl.DateTimeFormatOptions
): Intl.DateTimeFormat {
  const key = `${ locale }|${ timeZone }|${ JSON.stringify(options) }`;
  const cached = CACHE.get(key);

  if (cached !== undefined) return cached;

  let next: Intl.DateTimeFormat;

  try {
    next = new Intl.DateTimeFormat(locale, { ...options, timeZone });
  } catch {
    // Fuso IANA inválido — ou tag de idioma inválida — faz o `Intl` lançar
    // `RangeError`. Dentro de um `computed` isso derruba o render da árvore
    // inteira: um card perdido levaria a agenda junto. Cair no padrão do
    // ambiente mostra uma hora possivelmente errada, mas mantém a tela de pé; a
    // fonte do fuso é validada na entrada, em `ClockService.setTimezone`, e a
    // do idioma em `isLocale`.
    next = new Intl.DateTimeFormat(undefined, options);
  }

  if (CACHE.size >= MAX_FORMATTERS) CACHE.clear();

  CACHE.set(key, next);

  return next;
}

function format(
  iso: string,
  locale: string,
  timeZone: string,
  options: Intl.DateTimeFormatOptions
): string {
  const date = new Date(normalizeIso(iso));

  if (Number.isNaN(date.getTime())) return INVALID;

  return formatter(locale, timeZone, options).format(date);
}

/** `19:00` — 24h, porque placar e horário de esport não usam AM/PM. */
export function formatTime(iso: string, locale: string, timeZone: string): string {
  return format(iso, locale, timeZone, { hour: '2-digit', minute: '2-digit', hour12: false });
}

/** `21 Dec`, `21 de dez.`, `21 dic` — a ordem e o separador são do idioma. */
export function formatDay(iso: string, locale: string, timeZone: string): string {
  return format(iso, locale, timeZone, { day: '2-digit', month: 'short' });
}

/** `21 Dec, 19:00` */
export function formatDateTime(iso: string, locale: string, timeZone: string): string {
  return format(iso, locale, timeZone, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

/** Só para o teste: o cache é global e sobrevive entre specs. */
export function clearDateFormatters(): void {
  CACHE.clear();
}
