import {
  clearNumberFormatters,
  formatDecimal,
  formatInteger,
  formatPercent,
  formatSigned,
} from './format-number';

/**
 * As tags do `Intl`, e não os idiomas da UI: `en` sozinho resolve para as
 * convenções dos EUA, e o remote escreve datas no formato britânico. A
 * conversão mora em `INTL_LOCALES`; aqui se testa o formatador.
 */
const EN = 'en-GB';
const PT = 'pt-BR';
const ES = 'es-ES';

describe('format-number — o separador decimal é do idioma', () => {
  beforeEach(() => clearNumberFormatters());

  it('usa ponto em inglês e vírgula em português e espanhol', () => {
    // Era `toFixed(2)`, que escreve ponto nos três. O rating de `aspas` saía
    // `1.31` numa tela inteira em português — o detalhe que denuncia a
    // tradução antes de qualquer texto errado.
    expect(formatDecimal(1.31, EN)).toBe('1.31');
    expect(formatDecimal(1.31, PT)).toBe('1,31');
    expect(formatDecimal(1.31, ES)).toBe('1,31');
  });

  it('mantém a casa decimal mesmo quando ela é zero', () => {
    // `1.3` numa coluna de `1.24`, `1.31`, `1.30` desalinha o `tabular-nums`:
    // a largura do dígito só ajuda se o número de dígitos for o mesmo.
    expect(formatDecimal(1.3, EN)).toBe('1.30');
    expect(formatDecimal(1.3, PT)).toBe('1,30');
  });

  it('`NaN` e `Infinity` viram marcador, e não "NaN" escrito na célula', () => {
    expect(formatDecimal(Number.NaN, EN)).toBe('--');
    expect(formatInteger(Number.POSITIVE_INFINITY, PT)).toBe('--');
  });
});

describe('format-number — inteiro', () => {
  beforeEach(() => clearNumberFormatters());

  it('não inventa casa decimal', () => {
    expect(formatInteger(243, EN)).toBe('243');
    expect(formatInteger(243, PT)).toBe('243');
  });

  it('separa o milhar do jeito do idioma', () => {
    // Acima de mil o separador muda, e `${ value }` escreveria `1250` nos três.
    expect(formatInteger(1250, EN)).toBe('1,250');
    expect(formatInteger(1250, PT)).toBe('1.250');
  });
});

describe('format-number — percentual', () => {
  beforeEach(() => clearNumberFormatters());

  it('recebe pontos percentuais, e não fração', () => {
    // `winRate: 71` é o que o dado traz. Dividir por 100 em cada chamador é
    // exatamente a conta que uma tela esquece.
    expect(formatPercent(71, EN)).toBe('71%');
  });

  it('respeita a convenção de espaçamento de cada idioma', () => {
    // `es-ES` separa o número do sinal; `en-GB` e `pt-BR` não. É por isso que
    // a coluna de percentual fica mais larga em espanhol — ver o relatório.
    expect(formatPercent(71, PT)).toBe('71%');
    expect(formatPercent(71, ES).replace(/ | /g, ' ')).toBe('71 %');
  });
});

describe('format-number — saldo com sinal', () => {
  beforeEach(() => clearNumberFormatters());

  it('positivo leva sinal, zero não leva', () => {
    // `+0` pareceria saldo positivo numa coluna em que o sinal é a informação.
    expect(formatSigned(64, EN)).toBe('+64');
    expect(formatSigned(0, EN)).toBe('0');
  });

  it('negativo chega com o sinal do idioma', () => {
    expect(formatSigned(-19, EN)).toContain('19');
    expect(formatSigned(-19, PT)).toContain('19');
    expect(formatSigned(-19, EN).startsWith('+')).toBeFalse();
  });
});

describe('format-number — memoização', () => {
  it('o mesmo idioma e o mesmo formato devolvem o mesmo resultado', () => {
    // O cache é por `locale|opções`. Se a chave fosse só o idioma, a segunda
    // chamada com outro formato devolveria o formatador errado — um inteiro
    // sairia com duas casas.
    clearNumberFormatters();

    expect(formatDecimal(1.5, PT)).toBe('1,50');
    expect(formatInteger(1500, PT)).toBe('1.500');
    expect(formatDecimal(1.5, PT)).toBe('1,50');
  });
});
