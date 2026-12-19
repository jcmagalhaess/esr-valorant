/**
 * Guardas de tipo para a fronteira de dados.
 *
 * Hoje os adapters leem fixture, e um fixture é confiável. Eles existem mesmo
 * assim porque o fixture é temporário e a API não é: quando a origem virar
 * rede, é por aqui que a resposta passa, e o custo de escrever a validação
 * depois — com as telas já montadas em cima de tipos que mentem — é muito
 * maior do que escrevê-la agora.
 *
 * Hand-rolled, sem Zod. Adicionar um pacote a um remote federado não é grátis:
 * ele precisa entrar em `dependencies`, é avaliado pelo `fromPackageJson` do
 * `federation.config.mjs` e passa a ser mais um módulo compartilhado cuja
 * versão tem que casar com a do Host. Para a quantidade de schema que existe
 * aqui, estas trinta linhas pagam a conta. Se a camada de API crescer, a
 * decisão se reabre — e aí é um PR só dela.
 *
 * A convenção é uniforme: toda função devolve o valor validado **ou** o
 * `fallback`. Nenhuma lança. Dado ruim degrada para um campo vazio em vez de
 * derrubar a tela, que é a mesma política do `:filter` desconhecido.
 */

/** Índice seguro: `value` vem de fora e não pode alcançar o prototype. */
export function get(source: unknown, key: string): unknown {
  if (typeof source !== 'object' || source === null) return undefined;

  // `Object.hasOwn` e não `in`: `in` acha `constructor`, `toString` e
  // `__proto__`, que são truthy e passariam por campo preenchido.
  return Object.hasOwn(source, key) ? (source as Record<string, unknown>)[key] : undefined;
}

export function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

/**
 * Número finito.
 *
 * `Number.isFinite` e não `typeof === 'number'`: `NaN` e `Infinity` são
 * `number` e atravessariam até virar largura de barra — `width: NaN%` some da
 * tela sem erro no console.
 */
export function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

/** Array homogêneo: entradas que o `map` recusa saem fora em vez de virar `undefined` na lista. */
export function asArray<T>(value: unknown, map: (entry: unknown) => T | null): T[] {
  if (!Array.isArray(value)) return [];

  const parsed: T[] = [];

  for (const entry of value) {
    const item = map(entry);

    if (item !== null) parsed.push(item);
  }

  return parsed;
}

/** Valor dentro de uma lista fechada, ou o fallback. Usado para status e enums. */
export function asOneOf<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T
): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Mesma forma fechada de `assets.config.ts` e de `isSafeRouteSegment` no
 * contrato: o `id` vira chave de busca, `[src]` de imagem e, um dia, segmento
 * de URL. Recusar por construção é o que impede `../../` e `//outra-origem` de
 * chegarem lá — lista de bloqueio sempre perde.
 */
const SAFE_ID = /^[a-z0-9][a-z0-9-]*$/;

export function asId(value: unknown): string | null {
  const id = asString(value);

  return SAFE_ID.test(id) ? id : null;
}
