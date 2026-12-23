/**
 * A lista fechada de idiomas deste remote, e os três mapas que saem dela.
 *
 * Fechada de propósito: o idioma preferido mora no `localStorage` — que,
 * federado, é o **do Host** e aceita escrita de qualquer script da página — e
 * também chegará pelo contrato, de fora. Validar contra esta lista na leitura é
 * o que impede `locale = '../../etc'` de virar caminho de `import()` ou
 * `language=` de URL de API.
 */

export const LOCALES = ['en', 'pt-BR', 'es'] as const;

export type Locale = (typeof LOCALES)[number];

/**
 * Português do Brasil.
 *
 * O remote nasceu com `en` por uma convenção de código ("textos de UI em
 * inglês") que descrevia como **escrever** a tela, não que idioma o leitor
 * fala. O público deste portal lê português, então o padrão é português; o
 * inglês continua completo, e agora é mais um idioma e não o eixo.
 *
 * Isto é só o fallback: `localStorage` e o idioma do navegador vêm antes (ver
 * `detectLocale`), e quando `state.locale` existir no contrato quem manda é o
 * Host.
 *
 * `satisfies`, e não `: Locale`: a anotação alargaria o tipo para a união e o
 * guard `locale === DEFAULT_LOCALE` deixaria de estreitar — é ele que prova ao
 * compilador que o que sobra tem entrada em `LOADERS`.
 */
export const DEFAULT_LOCALE = 'pt-BR' satisfies Locale;

/**
 * Chave do idioma preferido.
 *
 * Prefixo com namespace pelo mesmo motivo do Pick'em: federado, o
 * `localStorage` é um só, dividido com a casca e com os outros remotes do
 * portal. Um `locale` solto seria sobrescrito pelo primeiro vizinho que tivesse
 * a mesma ideia.
 */
export const LOCALE_STORAGE_KEY = 'esr-valorant:locale';

/**
 * A tag BCP-47 que o `Intl` recebe — e que **não** é a mesma coisa que o idioma
 * da UI.
 *
 * `en` sozinho resolve para as convenções dos Estados Unidos: `Dec 21` e
 * `7:00 PM`. O remote escreve `21 Dec` e usa 24h desde sempre, que é a
 * convenção de esports (e o que `format-date.ts` já produzia com `en-GB` fixo).
 * Manter `en-GB` aqui preserva o formato existente sem obrigar cada chamada a
 * escolher região.
 */
export const INTL_LOCALES: Record<Locale, string> = {
  en: 'en-GB',
  'pt-BR': 'pt-BR',
  es: 'es-ES',
};

/**
 * O `language=` da `valorant-api.com`.
 *
 * A API devolve nome de agente e de mapa já traduzidos, e esses nomes são
 * **dado**, não dicionário (regra 10). Os três valores estão na lista que a API
 * aceita; um idioma novo aqui exige conferir a lista de lá antes.
 */
export const API_LANGUAGES: Record<Locale, string> = {
  en: 'en-US',
  'pt-BR': 'pt-BR',
  es: 'es-ES',
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

/**
 * A melhor correspondência entre o que o navegador pede e o que existe aqui.
 *
 * Duas passagens, nesta ordem: tag exata (`pt-BR`) e depois só o idioma
 * (`pt-PT` → `pt-BR`, `es-MX` → `es`). Sem a segunda, um navegador em `pt-PT`
 * — ou em `en-US`, que é o caso comum — cairia no fallback como se não
 * falasse nenhum dos três.
 *
 * Devolve `null` quando nada casa, para que quem chama decida o que é o
 * fallback em vez de receber `en` disfarçado de acerto.
 */
export function matchLocale(tags: readonly string[]): Locale | null {
  for (const tag of tags) {
    if (isLocale(tag)) return tag;
  }

  for (const tag of tags) {
    if (typeof tag !== 'string') continue;

    const primary = tag.split('-')[0]?.toLowerCase();
    const found = LOCALES.find((locale) => locale.split('-')[0].toLowerCase() === primary);

    if (found !== undefined) return found;
  }

  return null;
}
