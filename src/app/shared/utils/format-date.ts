/**
 * Formatação de data e hora com fuso **explícito**, sempre.
 *
 * Existe para que nenhum componente volte a chamar `toLocaleTimeString` sem
 * `timeZone`: sem o campo, o `Intl` usa o fuso do dispositivo, e aí a mesma
 * partida aparece 19:00 para quem abre em Fortaleza e 23:00 para quem abre em
 * Lisboa — enquanto o Host, logo acima, mostra o horário do fuso que a pessoa
 * escolheu. Duas horas na mesma tela, e a daqui sem saber que discorda.
 *
 * Funções puras, recebendo o fuso por parâmetro em vez de lerem um serviço:
 * assim dá para testar o resultado em vários fusos sem montar um `TestBed`, e
 * a dependência do relógio fica visível na chamada.
 */

/** Textos de UI em inglês, como o resto da tela. */
const LOCALE = 'en-GB';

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

function format(iso: string, timeZone: string, options: Intl.DateTimeFormatOptions): string {
  const date = new Date(normalizeIso(iso));

  if (Number.isNaN(date.getTime())) return INVALID;

  try {
    return new Intl.DateTimeFormat(LOCALE, { ...options, timeZone }).format(date);
  } catch {
    // Fuso IANA inválido faz o `Intl` lançar `RangeError`. Dentro de um
    // `computed` isso derruba o render da árvore inteira — um card perdido
    // levaria a agenda junto. Cair no fuso do dispositivo mostra uma hora
    // possivelmente errada, mas mantém a tela de pé; a fonte do fuso é
    // validada na entrada, em `ClockService.setTimezone`.
    return new Intl.DateTimeFormat(LOCALE, options).format(date);
  }
}

/** `19:00` — 24h, porque placar e horário de esport não usam AM/PM. */
export function formatTime(iso: string, timeZone: string): string {
  return format(iso, timeZone, { hour: '2-digit', minute: '2-digit', hour12: false });
}

/** `21 Dec` */
export function formatDay(iso: string, timeZone: string): string {
  return format(iso, timeZone, { day: '2-digit', month: 'short' });
}

/** `21 Dec, 19:00` */
export function formatDateTime(iso: string, timeZone: string): string {
  return format(iso, timeZone, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}
