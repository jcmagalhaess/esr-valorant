import { detectLocale } from '../../core/i18n/i18n.service';
import { DEFAULT_LOCALE, LOCALE_STORAGE_KEY } from '../../core/i18n/locale';

/**
 * **A suíte inteira roda no idioma padrão, fixado — e isto é de propósito.**
 *
 * `beforeEach` no suite raiz do Jasmine vale para todos os specs do projeto,
 * em qualquer arquivo, e roda antes do `beforeEach` de cada `describe`.
 *
 * Por que fixar: os specs de tela afirmam texto (`'AO VIVO'`, `'Em andamento'`),
 * e texto depende do idioma. Sem fixar, rodar o CI num navegador cujo
 * `navigator.languages` pede outro idioma quebra a suíte sem nenhum bug no
 * produto — foi exatamente o que mordeu o `valorant-assets.service.spec`.
 *
 * Por que **no padrão**, e não em `en`: só o dicionário do `DEFAULT_LOCALE` é
 * estático. Os outros dois chegam por `import()`, que não resolve dentro de um
 * `detectChanges()` síncrono — um spec fixado em `en` renderizaria em
 * português pelo fallback de `t()` e afirmaria o idioma errado achando que
 * testa o certo. Trocar o padrão, portanto, troca o idioma da suíte junto, e é
 * por isso que o primeiro teste abaixo existe: ele força a troca a ser
 * deliberada em vez de silenciosa.
 */
beforeEach(() => localStorage.setItem(LOCALE_STORAGE_KEY, DEFAULT_LOCALE));

describe('idioma padrão do remote', () => {
  afterEach(() => localStorage.setItem(LOCALE_STORAGE_KEY, DEFAULT_LOCALE));

  it('é português do Brasil', () => {
    // Trocar o padrão reescreve o idioma de toda a suíte — e, com ele, o
    // texto que ~30 specs de tela afirmam. Esta linha é o pedágio: a troca
    // falha aqui primeiro, com o motivo à vista, em vez de aparecer como
    // trinta falhas de rótulo espalhadas.
    expect(DEFAULT_LOCALE).toBe('pt-BR');
  });

  it('vale quando o navegador não pede nenhum dos três', () => {
    localStorage.removeItem(LOCALE_STORAGE_KEY);

    const navegador = spyOnProperty(window.navigator, 'languages', 'get');

    navegador.and.returnValue(['ja-JP', 'ko-KR']);

    expect(detectLocale()).toBe('pt-BR');
  });

  it('perde para o idioma do navegador, que perde para a escolha explícita', () => {
    // A ordem importa e é testada junta: escolha explícita > navegador >
    // padrão. Invertida, a preferência de quem trocou de idioma seria
    // sobrescrita pelo sistema a cada visita.
    const navegador = spyOnProperty(window.navigator, 'languages', 'get');

    navegador.and.returnValue(['es-MX']);

    localStorage.removeItem(LOCALE_STORAGE_KEY);
    expect(detectLocale()).toBe('es');

    localStorage.setItem(LOCALE_STORAGE_KEY, 'en');
    expect(detectLocale()).toBe('en');
  });
});
