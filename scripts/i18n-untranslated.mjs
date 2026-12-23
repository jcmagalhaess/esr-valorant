/**
 * Lista as chaves cujo valor em `pt-BR` / `es` é **idêntico ao inglês**.
 *
 * Nem toda coincidência é erro: `K/D`, `ACS` e `Upper Bracket` são
 * deliberadamente iguais nos três, e `glossary.ts` tem teste para isso. O que
 * este script procura é o resto — a frase que passou batido na tradução e
 * aparece em inglês numa tela em português, que é o que `locales.spec.ts` não
 * consegue ver (paridade de chave não é paridade de idioma).
 */

import EN from '../src/locales/en.json' with { type: 'json' };
import PT from '../src/locales/pt-BR.json' with { type: 'json' };
import ES from '../src/locales/es.json' with { type: 'json' };

function flatten(node, prefix = '') {
  const out = [];

  for (const [key, value] of Object.entries(node)) {
    const path = prefix ? `${ prefix }.${ key }` : key;

    if (typeof value === 'string') out.push([path, value]);
    else if (value && typeof value === 'object') out.push(...flatten(value, path));
  }

  return out;
}

const english = new Map(flatten(EN));

for (const [name, dictionary] of [['pt-BR', PT], ['es', ES]]) {
  const same = flatten(dictionary).filter(
    ([key, value]) => english.get(key) === value
  );

  console.log(`\n=== ${ name }: ${ same.length } de ${ english.size } chaves iguais ao inglês ===`);

  for (const [key, value] of same) console.log(`  ${ key } = ${ value }`);
}
