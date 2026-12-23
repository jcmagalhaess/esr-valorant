import EN from '../../../locales/en.json';
import ES from '../../../locales/es.json';
import PT from '../../../locales/pt-BR.json';
import { flattenKeys, IDictionary, lookup } from './dictionary';
import { glossaryKeys, LOCALIZED, UNTRANSLATED } from './glossary';
import { Locale, LOCALES } from './locale';

/**
 * Paridade entre os três dicionários.
 *
 * Isto não é zelo: **chave faltando não cai no inglês, cai na chave**. Sem o
 * dicionário ativo ter a chave, o que o usuário lê é
 * `event.standings.qualified` no meio da tabela — e isso é pior que um texto
 * errado, porque parece a tela quebrada. O fallback de `t()` cobre a janela do
 * `import()`, não o esquecimento de quem traduziu.
 *
 * Por que teste e não disciplina: o arquivo tem ~280 chaves em três cópias. Uma
 * chave nova entra pelo inglês, porque é nele que se escreve primeiro, e o
 * esquecimento nos outros dois só aparece para quem usa a tela naquele idioma.
 */

const DICTIONARIES: Record<Locale, IDictionary> = {
  en: EN as IDictionary,
  'pt-BR': PT as IDictionary,
  es: ES as IDictionary,
};

/** `{name}`, `{count}` — o conjunto tem que ser o mesmo nos três. */
function placeholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
}

function textAt(dictionary: IDictionary, key: string): string {
  const node = lookup(dictionary, key);

  return typeof node === 'string' ? node : '';
}

describe('dicionários — paridade de chaves', () => {
  const reference = flattenKeys(EN as IDictionary);

  it('o inglês não está vazio — senão a comparação abaixo passa sem comparar nada', () => {
    // Sem esta âncora, apagar `en.json` deixaria os três conjuntos vazios e
    // **iguais**: o teste de paridade continuaria verde sobre nada.
    expect(reference.length).toBeGreaterThan(100);
  });

  for (const locale of LOCALES) {
    it(`\`${ locale }\` tem exatamente o mesmo conjunto de chaves do inglês`, () => {
      const keys = flattenKeys(DICTIONARIES[locale]);
      const missing = reference.filter((key) => !keys.includes(key));
      const extra = keys.filter((key) => !reference.includes(key));

      expect(missing).withContext(`faltando em ${ locale }`).toEqual([]);
      expect(extra).withContext(`sobrando em ${ locale }`).toEqual([]);
    });

    it(`\`${ locale }\` não tem valor vazio`, () => {
      // Chave presente com string vazia passaria na paridade e sumiria da tela
      // — um rótulo invisível, que é o pior dos dois mundos.
      const empty = flattenKeys(DICTIONARIES[locale]).filter(
        (key) => textAt(DICTIONARIES[locale], key).trim() === ''
      );

      expect(empty).withContext(`vazias em ${ locale }`).toEqual([]);
    });

    it(`\`${ locale }\` mantém os mesmos parâmetros de interpolação`, () => {
      // Um `{count}` perdido na tradução não quebra nada: a frase só perde o
      // número e vira "partidas nesta aba". `interpolate` deixa o marcador
      // sobrando visível, mas o marcador **ausente** não deixa rastro.
      const divergent = reference.filter((key) => {
        const expected = placeholders(textAt(EN as IDictionary, key)).join(',');

        return placeholders(textAt(DICTIONARIES[locale], key)).join(',') !== expected;
      });

      expect(divergent).withContext(`parâmetros divergentes em ${ locale }`).toEqual([]);
    });
  }
});

describe('glossário', () => {
  it('todo termo do glossário existe nos três dicionários', () => {
    const reference = flattenKeys(EN as IDictionary);
    const missing = glossaryKeys().filter((key) => !reference.includes(key));

    expect(missing).withContext('termo listado no glossário sem chave').toEqual([]);
  });

  for (const key of UNTRANSLATED) {
    it(`\`${ key }\` não se traduz — o valor é o mesmo nos três`, () => {
      // `K/D`, `ACS`, `Upper Bracket`: quem lê esports lê isso em qualquer
      // idioma, e "Taxa de Abates por Morte" não ajuda ninguém. Este teste é o
      // que impede uma passada de tradução bem-intencionada de desfazer a
      // decisão sem ninguém notar.
      const values = LOCALES.map((locale) => textAt(DICTIONARIES[locale], key));

      expect(new Set(values).size).withContext(`${ key }: ${ values.join(' | ') }`).toBe(1);
    });
  }

  for (const term of LOCALIZED) {
    it(`\`${ term.key }\` tem a forma local de cada idioma`, () => {
      // O inverso do bloco acima: `Free Agent` / `Agente livre` / `Agente
      // libre` têm forma consagrada em cada mercado, e deixar os três iguais
      // seria esquecer de traduzir.
      for (const locale of LOCALES) {
        expect(textAt(DICTIONARIES[locale], term.key))
          .withContext(`${ term.key } em ${ locale } — ${ term.why }`)
          .toBe(term[locale]);
      }
    });
  }
});
