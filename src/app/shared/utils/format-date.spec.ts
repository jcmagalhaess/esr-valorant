import { clearDateFormatters, formatDateTime, formatDay, formatTime } from './format-date';

/**
 * Instante escolhido para cair em dias diferentes conforme o fuso: 02:30 UTC
 * de 22/dez é ainda 23:30 de 21/dez em Fortaleza (UTC−3). Um formatador que
 * ignorasse o `timeZone` passaria nos casos de hora e só erraria o dia — que é
 * justamente o erro que ninguém nota em review.
 */
const ISO = '2026-12-22T02:30:00Z';

/**
 * As tags do `Intl`, e não os idiomas da UI.
 *
 * `en` é servido por `en-GB` de propósito (ver `INTL_LOCALES`): `en` sozinho
 * resolveria para as convenções dos EUA e trocaria `21 Dec` por `Dec 21`.
 */
const EN = 'en-GB';
const PT = 'pt-BR';

describe('format-date — data sem hora é meia-noite local', () => {
  // `new Date('2026-08-01')` é meia-noite em UTC pela especificação. Sem a
  // normalização, formatar essa string em `America/Fortaleza` (UTC-3) escreve
  // o **dia anterior** no card — e discorda do badge de estado, que já lia a
  // mesma string como meia-noite local.
  it('não volta um dia ao formatar data sem hora', () => {
    expect(formatDay('2026-08-01', EN, 'America/Fortaleza')).toBe('01 Aug');
    expect(formatDay('2026-08-25', EN, 'America/Fortaleza')).toBe('25 Aug');
  });

  it('data com hora continua sendo lida como sempre foi', () => {
    expect(formatDay('2026-08-01T10:00', EN, 'America/Fortaleza')).toBe('01 Aug');
  });

  it('data ilegível continua virando marcador, e não `Invalid Date`', () => {
    expect(formatDay('em breve', EN, 'America/Fortaleza')).toBe('--');
    expect(formatDay('2026-13-45', EN, 'America/Fortaleza')).toBe('--');
  });
});

describe('format-date', () => {
  it('formata a hora no fuso pedido, e não no da máquina', () => {
    expect(formatTime(ISO, EN, 'UTC')).toBe('02:30');
    expect(formatTime(ISO, EN, 'America/Fortaleza')).toBe('23:30');
    expect(formatTime(ISO, EN, 'Europe/Lisbon')).toBe('02:30');
    expect(formatTime(ISO, EN, 'Asia/Tokyo')).toBe('11:30');
  });

  it('vira o dia junto com o fuso', () => {
    expect(formatDay(ISO, EN, 'UTC')).toBe('22 Dec');
    expect(formatDay(ISO, EN, 'America/Fortaleza')).toBe('21 Dec');
    expect(formatDay(ISO, EN, 'Asia/Tokyo')).toBe('22 Dec');
  });

  it('formata data e hora juntas', () => {
    expect(formatDateTime(ISO, EN, 'America/Fortaleza')).toBe('21 Dec, 23:30');
  });

  it('usa 24h, sem AM/PM', () => {
    expect(formatTime('2026-12-22T19:00:00Z', EN, 'UTC')).toBe('19:00');
  });

  it('devolve marcador para data inválida, em vez de "Invalid Date"', () => {
    // Com data vinda de API isto deixa de ser hipótese.
    expect(formatTime('qualquer coisa', EN, 'UTC')).toBe('--');
    expect(formatDay('', EN, 'UTC')).toBe('--');
    expect(formatDateTime('2026-13-45', EN, 'UTC')).toBe('--');
  });

  it('não lança com fuso inválido — a tela fica de pé', () => {
    // `Intl` lança `RangeError` aqui, e dentro de um `computed` isso derrubaria
    // o render da agenda inteira por causa de um card.
    expect(() => formatTime(ISO, EN, 'Nao/Existe')).not.toThrow();
    expect(formatTime(ISO, EN, 'Nao/Existe')).not.toBe('--');
  });
});

describe('format-date — idioma e fuso andam juntos', () => {
  beforeEach(() => clearDateFormatters());

  it('o mês sai no idioma pedido, com o mesmo fuso', () => {
    // Era um `const LOCALE = 'en-GB'` fixo: toda data do remote saía em inglês,
    // inclusive no meio de uma tela em português.
    const emIngles = formatDay(ISO, EN, 'America/Fortaleza');
    const emPortugues = formatDay(ISO, PT, 'America/Fortaleza');

    expect(emIngles).toBe('21 Dec');
    expect(emPortugues).not.toBe(emIngles);
    expect(emPortugues).toContain('21');
  });

  it('trocar o idioma não troca o dia', () => {
    // O fuso é o do `ClockService`, e é ele que decide o dia. Se o idioma
    // mexesse nisso, a mesma partida apareceria em dias diferentes conforme o
    // idioma escolhido.
    for (const locale of [EN, PT, 'es-ES']) {
      expect(formatDay(ISO, locale, 'UTC')).withContext(locale).toContain('22');
      expect(formatDay(ISO, locale, 'America/Fortaleza')).withContext(locale).toContain('21');
    }
  });

  it('a hora continua em 24h em qualquer idioma', () => {
    // Em `en-US` o padrão é `7:00 PM`; `hour12: false` é o que mantém o placar
    // e a agenda com a mesma largura nos três.
    for (const locale of [EN, PT, 'es-ES']) {
      expect(formatTime('2026-12-22T19:00:00Z', locale, 'UTC')).withContext(locale).toBe('19:00');
    }
  });

  it('idioma que o `Intl` não conhece não derruba a tela', () => {
    expect(() => formatDay(ISO, 'nao-existe', 'UTC')).not.toThrow();
  });
});
