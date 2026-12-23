import { TestBed } from '@angular/core/testing';
import { interpolate, isPluralNode, lookup } from './dictionary';
import { detectLocale, I18nService } from './i18n.service';
import { isLocale, LOCALE_STORAGE_KEY, matchLocale } from './locale';

/**
 * **Pino global de idioma para a suíte inteira.**
 *
 * Declarado fora de qualquer `describe`, então o Jasmine o registra na suíte
 * raiz e ele roda antes de **todo** spec do projeto — inclusive os que montam
 * tela e comparam texto.
 *
 * Existe porque `detectLocale()` lê `navigator.languages` quando não há
 * preferência guardada, e isso é o idioma da **máquina de quem roda o teste**:
 * num Windows em português a suíte inteira renderizaria em pt-BR e as
 * asserções em inglês falhariam — num computador, e não no outro. Um teste que
 * depende do idioma do sistema operacional é um teste que não vale nada.
 *
 * O `localStorage` vence a detecção, então gravar `en` aqui fixa a suíte no
 * padrão do remote sem tocar em nenhum spec.
 */
beforeEach(() => {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, 'en');
  } catch {
    // Storage bloqueado no runner: a detecção cai em `navigator.languages`, e
    // o Chrome headless do CI reporta `en-US`.
  }
});

describe('locale — lista fechada', () => {
  it('aceita só os três idiomas', () => {
    expect(isLocale('en')).toBeTrue();
    expect(isLocale('pt-BR')).toBeTrue();
    expect(isLocale('es')).toBeTrue();
  });

  it('recusa o que não está na lista, inclusive o que parece caminho', () => {
    // O valor vem do `localStorage` — federado, o **do Host** —, e vira parte
    // de uma query string da API. Sem a lista fechada, `../../etc` chegaria lá.
    for (const hostil of ['', 'pt', 'EN', '../../etc', 'en-US', null, 42, {}]) {
      expect(isLocale(hostil)).withContext(JSON.stringify(hostil)).toBeFalse();
    }
  });

  it('casa o idioma do navegador pela tag inteira e depois pelo primário', () => {
    expect(matchLocale(['pt-BR', 'en'])).toBe('pt-BR');
    // `en-US` não está na lista, mas `en` está: sem a segunda passagem, o caso
    // mais comum de todos cairia no fallback como se não falasse nenhum.
    expect(matchLocale(['en-US'])).toBe('en');
    expect(matchLocale(['pt-PT'])).toBe('pt-BR');
    expect(matchLocale(['es-MX'])).toBe('es');
    expect(matchLocale(['de-DE', 'ja-JP'])).toBeNull();
  });
});

describe('detectLocale — localStorage → navigator → en', () => {
  afterEach(() => localStorage.removeItem(LOCALE_STORAGE_KEY));

  it('a preferência guardada vence a do navegador', () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, 'es');

    expect(detectLocale()).toBe('es');
  });

  it('valor forjado no storage é ignorado, e não vira idioma', () => {
    // `localStorage` aceita escrita de qualquer script da página. Mesma
    // política dos palpites do Pick'em: validar na **leitura**.
    localStorage.setItem(LOCALE_STORAGE_KEY, 'klingon');

    expect(isLocale(detectLocale())).toBeTrue();
  });

  it('a chave é prefixada pelo remote', () => {
    // Federado o storage é um só, dividido com a casca e com os outros
    // remotes. Um `locale` solto seria sobrescrito pelo primeiro vizinho.
    expect(LOCALE_STORAGE_KEY.startsWith('esr-valorant:')).toBeTrue();
  });
});

describe('dictionary — busca, plural e interpolação', () => {
  const dictionary = {
    a: { b: 'texto' },
    plural: { one: '{count} partida', other: '{count} partidas' },
  };

  it('chave que alcança o prototype devolve nulo, e não uma função', () => {
    // A chave pode ser montada com dado (`common.regions.${ region }`), e
    // `constructor` devolveria algo truthy — que escaparia de um `??` e
    // escreveria `function Object() { [native code] }` na tela.
    expect(lookup(dictionary, 'constructor')).toBeNull();
    expect(lookup(dictionary, 'a.toString')).toBeNull();
    expect(lookup(dictionary, '__proto__.x')).toBeNull();
  });

  it('nó de plural é reconhecido; namespace comum não', () => {
    expect(isPluralNode({ one: 'x', other: 'y' })).toBeTrue();
    expect(isPluralNode({ title: 'x' })).toBeFalse();
    expect(isPluralNode({})).toBeFalse();
  });

  it('parâmetro ausente deixa o marcador à vista', () => {
    // Apagá-lo seria pior: `Abrir perfil de` sem nome parece texto truncado, e
    // ninguém descobre qual chamada esqueceu o argumento.
    expect(interpolate('Olá {name}', {})).toBe('Olá {name}');
    expect(interpolate('Olá {name}', { name: 'aspas' })).toBe('Olá aspas');
  });
});

describe('I18nService', () => {
  let i18n: I18nService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    i18n = TestBed.inject(I18nService);
  });

  afterEach(() => localStorage.setItem(LOCALE_STORAGE_KEY, 'en'));

  it('nasce em inglês, com o dicionário já carregado', () => {
    expect(i18n.locale()).toBe('en');
    expect(i18n.ready()).toBeTrue();
    expect(i18n.t('spoilers.toggle')).toBe('No Spoilers');
  });

  it('o idioma da UI e a tag do `Intl` são coisas diferentes', () => {
    // `en` resolveria para as convenções dos EUA e trocaria `21 Dec` por
    // `Dec 21` em toda data do remote.
    expect(i18n.intlLocale()).toBe('en-GB');
  });

  it('idioma fora da lista é ignorado, e o anterior permanece', () => {
    i18n.setLocale('klingon');

    expect(i18n.locale()).toBe('en');
  });

  it('a troca é imediata — sem recarregar e sem esperar o dicionário', async () => {
    i18n.setLocale('pt-BR');

    // O signal já virou no mesmo tique: é isso que faz data e número acertarem
    // antes de o chunk do dicionário chegar.
    expect(i18n.locale()).toBe('pt-BR');
    expect(i18n.intlLocale()).toBe('pt-BR');

    // Enquanto o `import()` não resolve, `t()` serve o inglês — e não a chave.
    expect(i18n.t('spoilers.toggle')).not.toBe('spoilers.toggle');

    await new Promise<void>((resolve) => setTimeout(resolve));

    expect(i18n.ready()).toBeTrue();
    expect(i18n.t('spoilers.toggle')).toBe('Sem Spoilers');
  });

  it('`setLocale` grava a preferência; `applyHostLocale` não', async () => {
    // A preferência é do Host quando ele existe (regra 9). Duplicá-la no
    // storage daqui criaria uma segunda fonte de verdade que envelhece.
    i18n.applyHostLocale('es');
    await new Promise<void>((resolve) => setTimeout(resolve));

    expect(i18n.locale()).toBe('es');
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en');

    i18n.setLocale('pt-BR');

    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('pt-BR');
  });

  it('o plural sai do `Intl.PluralRules`, e não de um `=== 1`', async () => {
    expect(i18n.t('events.teams', { count: 1 })).toBe('1 team');
    expect(i18n.t('events.teams', { count: 0 })).toBe('0 teams');
    expect(i18n.t('events.teams', { count: 8 })).toBe('8 teams');

    i18n.setLocale('pt-BR');
    await new Promise<void>((resolve) => setTimeout(resolve));

    expect(i18n.t('events.teams', { count: 1 })).toBe('1 equipe');
    expect(i18n.t('events.teams', { count: 8 })).toBe('8 equipes');
  });

  it('o ordinal é gramática do idioma, e sai do dicionário', async () => {
    // `1st`/`2nd`/`3rd`/`4th` em inglês, `1º` em português. Um `º` colado no
    // template só estaria certo em dois dos três idiomas.
    const place = (n: number): string =>
      i18n.t('event.overview.placement', { count: n }, { plural: 'ordinal' });

    expect(place(1)).toBe('1st');
    expect(place(2)).toBe('2nd');
    expect(place(3)).toBe('3rd');
    expect(place(4)).toBe('4th');

    i18n.setLocale('pt-BR');
    await new Promise<void>((resolve) => setTimeout(resolve));

    expect(place(1)).toBe('1º');
    expect(place(3)).toBe('3º');
  });

  it('chave desconhecida devolve a própria chave, e não `[object Object]`', () => {
    expect(i18n.t('nao.existe')).toBe('nao.existe');
    // Namespace alcançado por chave incompleta também: devolver o objeto
    // escreveria `[object Object]` no meio da tela.
    expect(i18n.t('event.standings')).toBe('event.standings');
  });
});
