import { formatDateTime, formatDay, formatTime } from './format-date';

/**
 * Instante escolhido para cair em dias diferentes conforme o fuso: 02:30 UTC
 * de 22/dez é ainda 23:30 de 21/dez em Fortaleza (UTC−3). Um formatador que
 * ignorasse o `timeZone` passaria nos casos de hora e só erraria o dia — que é
 * justamente o erro que ninguém nota em review.
 */
const ISO = '2026-12-22T02:30:00Z';

describe('format-date — data sem hora é meia-noite local', () => {
  // `new Date('2026-08-01')` é meia-noite em UTC pela especificação. Sem a
  // normalização, formatar essa string em `America/Fortaleza` (UTC-3) escreve
  // o **dia anterior** no card — e discorda do badge de estado, que já lia a
  // mesma string como meia-noite local.
  it('não volta um dia ao formatar data sem hora', () => {
    expect(formatDay('2026-08-01', 'America/Fortaleza')).toBe('01 Aug');
    expect(formatDay('2026-08-25', 'America/Fortaleza')).toBe('25 Aug');
  });

  it('data com hora continua sendo lida como sempre foi', () => {
    expect(formatDay('2026-08-01T10:00', 'America/Fortaleza')).toBe('01 Aug');
  });

  it('data ilegível continua virando marcador, e não `Invalid Date`', () => {
    expect(formatDay('em breve', 'America/Fortaleza')).toBe('--');
    expect(formatDay('2026-13-45', 'America/Fortaleza')).toBe('--');
  });
});

describe('format-date', () => {
  it('formata a hora no fuso pedido, e não no da máquina', () => {
    expect(formatTime(ISO, 'UTC')).toBe('02:30');
    expect(formatTime(ISO, 'America/Fortaleza')).toBe('23:30');
    expect(formatTime(ISO, 'Europe/Lisbon')).toBe('02:30');
    expect(formatTime(ISO, 'Asia/Tokyo')).toBe('11:30');
  });

  it('vira o dia junto com o fuso', () => {
    expect(formatDay(ISO, 'UTC')).toBe('22 Dec');
    expect(formatDay(ISO, 'America/Fortaleza')).toBe('21 Dec');
    expect(formatDay(ISO, 'Asia/Tokyo')).toBe('22 Dec');
  });

  it('formata data e hora juntas', () => {
    expect(formatDateTime(ISO, 'America/Fortaleza')).toBe('21 Dec, 23:30');
  });

  it('usa 24h, sem AM/PM', () => {
    expect(formatTime('2026-12-22T19:00:00Z', 'UTC')).toBe('19:00');
  });

  it('devolve marcador para data inválida, em vez de "Invalid Date"', () => {
    // Com data vinda de API isto deixa de ser hipótese.
    expect(formatTime('qualquer coisa', 'UTC')).toBe('--');
    expect(formatDay('', 'UTC')).toBe('--');
    expect(formatDateTime('2026-13-45', 'UTC')).toBe('--');
  });

  it('não lança com fuso inválido — a tela fica de pé', () => {
    // `Intl` lança `RangeError` aqui, e dentro de um `computed` isso derrubaria
    // o render da agenda inteira por causa de um card.
    expect(() => formatTime(ISO, 'Nao/Existe')).not.toThrow();
    expect(formatTime(ISO, 'Nao/Existe')).not.toBe('--');
  });
});
