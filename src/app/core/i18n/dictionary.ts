/**
 * O formato do dicionário e as três operações que o serviço faz sobre ele:
 * procurar uma chave, escolher a forma de plural e interpolar os parâmetros.
 *
 * Funções puras, fora do serviço, para que o teste de paridade e o de
 * interpolação rodem sem `TestBed` — e para que nenhuma delas possa ler um
 * signal por acidente.
 */

/** Nó do dicionário: texto, formas de plural ou outro nível de namespace. */
export interface IDictionary {
  readonly [key: string]: string | IDictionary;
}

/** O que a interpolação aceita. Números passam por `Intl` **antes** de chegar aqui. */
export type TranslateParams = Readonly<Record<string, string | number>>;

/** Categorias do CLDR. `other` existe em todo idioma e é o fallback. */
const PLURAL_CATEGORIES: readonly Intl.LDMLPluralRule[] = [
  'zero',
  'one',
  'two',
  'few',
  'many',
  'other',
];

const PLACEHOLDER = /\{(\w+)\}/g;

/**
 * Caminho pontilhado (`event.standings.qualified`) até o nó.
 *
 * `Object.hasOwn` antes de descer, e não `node[part]`: a chave pode vir de
 * concatenação com dado (`common.regions.${region}`), e `constructor` ou
 * `toString` devolvem função — truthy, que escaparia de um `??` e viraria
 * `function Object() { [native code] }` escrito na tela. Mesma política do
 * `STATUS_LABELS` do card.
 */
export function lookup(dictionary: IDictionary, key: string): string | IDictionary | null {
  let node: string | IDictionary = dictionary;

  for (const part of key.split('.')) {
    if (typeof node === 'string' || !Object.hasOwn(node, part)) return null;

    node = node[part];
  }

  return node;
}

/**
 * Todas as chaves folha, achatadas, em ordem.
 *
 * É a lista que o teste de paridade compara entre os três arquivos. Folha é o
 * que importa: um namespace sem filhos não é texto que alguém veja.
 */
export function flattenKeys(dictionary: IDictionary, prefix = ''): string[] {
  const keys: string[] = [];

  for (const [key, value] of Object.entries(dictionary)) {
    const path = prefix === '' ? key : `${ prefix }.${ key }`;

    if (typeof value === 'string') keys.push(path);
    else keys.push(...flattenKeys(value, path));
  }

  return keys.sort();
}

/**
 * Escolhe a forma de plural de um nó.
 *
 * `Intl.PluralRules` e não `count === 1 ? a : b`: a regra é do idioma, não do
 * código. Em `pt-BR` e `es` o zero é plural ("0 partidas"), em `en` também — mas
 * a conta deixa de valer no primeiro idioma com dual ou paucal, e aí o `if`
 * teria que ser reescrito em todo lugar que conta alguma coisa.
 *
 * `type: 'ordinal'` serve ao `3rd` / `3º` / `3.º` da colocação no torneio, que é
 * a mesma máquina com outra tabela.
 */
export function selectPlural(
  node: IDictionary,
  count: number,
  intlLocale: string,
  type: Intl.PluralRuleType
): string | null {
  let category: Intl.LDMLPluralRule = 'other';

  try {
    category = new Intl.PluralRules(intlLocale, { type }).select(count);
  } catch {
    // Tag que o `Intl` não conhece. Cair em `other` escreve um plural possivelmente
    // errado; lançar aqui derrubaria a árvore inteira por causa de um rótulo.
  }

  const chosen = Object.hasOwn(node, category) ? node[category] : node['other'];

  return typeof chosen === 'string' ? chosen : null;
}

/** Um nó é de plural quando só tem categorias do CLDR dentro. */
export function isPluralNode(node: IDictionary): boolean {
  const keys = Object.keys(node);

  return (
    keys.length > 0 &&
    keys.every((key) => (PLURAL_CATEGORIES as readonly string[]).includes(key))
  );
}

/**
 * `{nome}` vira o parâmetro; o que não tiver parâmetro **fica como está**.
 *
 * Apagar o marcador seria pior: `Abrir perfil de` sem nome parece um texto
 * truncado e ninguém descobre qual chamada esqueceu o argumento. O resultado vai
 * para a tela por interpolação do Angular, que é quem escapa — nada aqui monta
 * HTML.
 */
export function interpolate(template: string, params: TranslateParams | undefined): string {
  if (params === undefined) return template;

  return template.replace(PLACEHOLDER, (match, name: string) =>
    Object.hasOwn(params, name) ? `${ params[name] }` : match
  );
}
