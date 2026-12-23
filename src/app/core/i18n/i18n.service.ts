import { computed, Injectable, signal } from '@angular/core';
import {
  IDictionary,
  interpolate,
  isPluralNode,
  lookup,
  selectPlural,
  TranslateParams,
} from './dictionary';
import PT_BR from '../../../locales/pt-BR.json';
import {
  DEFAULT_LOCALE,
  INTL_LOCALES,
  isLocale,
  Locale,
  LOCALE_STORAGE_KEY,
  matchLocale,
} from './locale';

/**
 * Como cada idioma chega ao bundle.
 *
 * **O estático é o do `DEFAULT_LOCALE`**, e os outros dois entram por
 * `import()`. Alguém precisa estar presente no primeiro quadro, senão a tela
 * nasce escrevendo chaves até a promessa resolver — e quem serve esse quadro é
 * o fallback de `t()`, que é este dicionário. Por isso os dois andam juntos:
 * com `pt-BR` padrão e `en` estático, a tela nasceria **em inglês** e trocaria
 * para português um quadro depois, que é pior que a chave crua porque parece
 * intencional.
 *
 * Os outros dois viram chunk próprio, que é o que o Checklist cobra
 * ("carregados sob demanda e não os três de uma vez").
 *
 * `import()` com caminho **literal**, um por idioma, e não
 * `import(`../../../locales/${ locale }.json`)`: o template literal faz o
 * bundler empacotar o diretório inteiro — os três arquivos no mesmo chunk — e
 * ainda transforma o nome do idioma em parte de um caminho, que é entrada
 * externa. A lista fechada resolve os dois de uma vez.
 */
const LOADERS: Record<Exclude<Locale, 'pt-BR'>, () => Promise<{ default: IDictionary }>> = {
  en: () => import('../../../locales/en.json'),
  es: () => import('../../../locales/es.json'),
};

export interface ITranslateOptions {
  /** `ordinal` para `3rd` / `3º` / `3.º`. Cardinal é o padrão. */
  plural?: Intl.PluralRuleType;
}

/**
 * O idioma do remote: detecção, troca em runtime e a função que as telas usam.
 *
 * **Dicionário em runtime, e não `@angular/localize`.** Um build por idioma
 * significaria três `remoteEntry.json`, três URLs no manifesto do Host e uma
 * troca de idioma que exige recarregar a página — e recarregar perde a tela
 * aberta, o filtro e o modal em foco. Com dicionário, o idioma é um signal: o
 * Host troca, as telas recomputam, nada remonta.
 *
 * Nenhum pacote de i18n. Interpolação é um `replace`, plural é
 * `Intl.PluralRules` e formatação é `Intl.NumberFormat` / `Intl.DateTimeFormat`
 * — tudo nativo. Pela lição do `zod`, módulo compartilhado na federação é
 * empacotado inteiro, sem tree-shaking: 300 KB para resolver `{count}` não cabe
 * no orçamento deste remote.
 *
 * **Quem manda no idioma é o Host** (regra 9). A detecção abaixo é o fallback de
 * quando o remote roda sozinho; quando `state.locale` existir no contrato, a
 * emenda é `applyHostLocale()` — e nenhum componente muda, porque todos já leem
 * o signal.
 */
@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly _locale = signal<Locale>(detectLocale());

  /**
   * Os dicionários já carregados. O do `DEFAULT_LOCALE` nasce dentro porque é
   * o estático — e é ele que `t()` serve enquanto o chunk do idioma escolhido
   * está a caminho.
   */
  private readonly _dictionaries = signal<Partial<Record<Locale, IDictionary>>>({
    [DEFAULT_LOCALE]: PT_BR as IDictionary,
  });

  /** O idioma ativo. Leitura pública, escrita só por `setLocale`/`applyHostLocale`. */
  public readonly locale = this._locale.asReadonly();

  /**
   * A tag BCP-47 do `Intl`, derivada do idioma.
   *
   * Separada de propósito: `en` é o idioma da UI, `en-GB` é a convenção de data
   * e número. Confundir os dois trocaria `21 Dec` por `Dec 21` sem ninguém
   * pedir.
   */
  public readonly intlLocale = computed(() => INTL_LOCALES[this._locale()]);

  /** O dicionário do idioma ativo já chegou. Falso só na janela do `import()`. */
  public readonly ready = computed(() => this._dictionaries()[this._locale()] !== undefined);

  constructor() {
    void this._load(this._locale());
  }

  /**
   * Traduz, interpola e escolhe o plural.
   *
   * Propriedade de instância com arrow function, e não método: as telas a
   * expõem direto ao template (`protected readonly t = inject(I18nService).t`),
   * e um método perderia o `this` ao ser passado assim.
   *
   * Ela **lê dois signals** a cada chamada, e é isso que a torna reativa: o
   * template que chama `t()` vira consumidor de `_locale` e `_dictionaries`, e
   * recomputa sozinho quando o idioma troca. É também por isso que não há
   * `@Pipe` aqui — um pipe puro memoiza pelo argumento, devolveria o texto do
   * idioma anterior e só mudaria quando a chave mudasse, que é nunca.
   */
  public readonly t = (
    key: string,
    params?: TranslateParams,
    options?: ITranslateOptions
  ): string => {
    const dictionaries = this._dictionaries();
    const active = dictionaries[this._locale()];

    // Fallback para o idioma estático **só** enquanto o chunk do idioma ativo
    // não chegou. Chave faltando não cai aqui: `locales.spec.ts` prova que os
    // três arquivos têm o mesmo conjunto, e sem essa prova o que apareceria na
    // tela seria a chave crua — `event.standings.qualified` no meio da tabela.
    const node =
      this._resolve(active, key) ?? this._resolve(dictionaries[DEFAULT_LOCALE], key);

    if (node === null) return key;

    if (typeof node === 'string') return interpolate(node, params);

    const count = params?.['count'];

    if (typeof count !== 'number') return key;

    const form = selectPlural(node, count, this.intlLocale(), options?.plural ?? 'cardinal');

    return form === null ? key : interpolate(form, params);
  };

  /**
   * Troca de idioma pedida **daqui** — o seletor local, rodando sozinho.
   *
   * Grava a preferência: rodando standalone não há Host para lembrar dela. Valor
   * fora da lista fechada é ignorado e o idioma anterior permanece, mesma
   * política de `ClockService.setTimezone`.
   */
  public setLocale(value: string): void {
    if (!isLocale(value) || value === this._locale()) return;

    this._apply(value);
    this._persist(value);
  }

  /**
   * Troca de idioma vinda do **Host** — a emenda do contrato.
   *
   * Não grava no `localStorage`: a preferência é do Host, e duplicá-la aqui
   * criaria uma segunda fonte de verdade que envelhece. Hoje ninguém chama;
   * quando `state.locale` existir, é um `effect` na raiz do remote.
   */
  public applyHostLocale(value: string): void {
    if (!isLocale(value) || value === this._locale()) return;

    this._apply(value);
  }

  /**
   * O idioma troca **antes** do dicionário chegar, e isso é intencional.
   *
   * Segurar a troca até o `import()` resolver deixaria a tela congelada no
   * idioma velho por um quadro de rede; trocando já, data e número — que não
   * dependem de dicionário — acertam na hora, e o texto acompanha quando o
   * chunk chega. O fallback de `t()` cobre a janela.
   */
  private _apply(locale: Locale): void {
    this._locale.set(locale);
    void this._load(locale);
  }

  private async _load(locale: Locale): Promise<void> {
    if (locale === DEFAULT_LOCALE || this._dictionaries()[locale] !== undefined) return;

    try {
      const module = await LOADERS[locale]();

      this._dictionaries.update((current) => ({ ...current, [locale]: module.default }));
    } catch {
      // Chunk fora do ar (deploy no meio, rede caindo). A tela continua em
      // inglês, que é o fallback de `t()` — e não escrevendo chaves.
    }
  }

  private _persist(locale: Locale): void {
    try {
      globalThis.localStorage?.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // Cota estourada ou storage negado pela política de cookies. A sessão
      // continua no idioma escolhido; só a próxima visita volta a detectar.
    }
  }

  private _resolve(
    dictionary: IDictionary | undefined,
    key: string
  ): string | IDictionary | null {
    if (dictionary === undefined) return null;

    const node = lookup(dictionary, key);

    if (node === null || typeof node === 'string') return node;

    // Namespace alcançado por chave incompleta (`event.standings`) não é texto:
    // devolver o objeto faria o template escrever `[object Object]`.
    return isPluralNode(node) ? node : null;
  }
}

/**
 * `localStorage` → `navigator.languages` → `en`.
 *
 * Nesta ordem porque a escolha explícita vence a do sistema. O valor do
 * `localStorage` é **entrada não confiável** (regra 8): federado ele é o do
 * Host e aceita escrita de qualquer script da página, então passa por
 * `isLocale` antes de qualquer uso — o mesmo que o Pick'em faz com os palpites.
 *
 * Fora do serviço para rodar sem `TestBed`.
 */
export function detectLocale(): Locale {
  try {
    const stored = globalThis.localStorage?.getItem(LOCALE_STORAGE_KEY);

    if (isLocale(stored)) return stored;
  } catch {
    // `getItem` lança quando o navegador bloqueia storage de terceiros — que é
    // exatamente o caso de um remote federado num iframe de terceiro.
  }

  const languages = globalThis.navigator?.languages ?? [];

  return matchLocale(languages) ?? DEFAULT_LOCALE;
}
