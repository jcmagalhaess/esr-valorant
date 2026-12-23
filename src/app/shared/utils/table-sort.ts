/**
 * Estado de ordenação de uma tabela, separado de quem desenha.
 *
 * Existe porque **duas** tabelas do remote ordenam por cabeçalho — os líderes
 * do torneio e a tela de Statistics — e as duas precisam das mesmas três
 * decisões: qual coluna começa em que sentido, o que um segundo clique faz e o
 * que o `aria-sort` anuncia. Escritas em dois lugares, uma delas ganharia a
 * inversão errada e ninguém notaria: a seta continua aparecendo.
 *
 * O que **não** mora aqui é o comparador. Comparar `IEventLeader` e
 * `IRankedPlayer` exige conhecer os campos de cada um, e um comparador genérico
 * por string de chave devolveria `unknown` e empurraria o `any` para dentro das
 * telas.
 */

export type SortDirection = 'asc' | 'desc';

/** Uma coluna ordenável. `numeric` decide o alinhamento **e** o sentido inicial. */
export interface ISortColumn<K extends string> {
  key: K;
  /**
   * Chave do dicionário, e não o rótulo. As listas de coluna são constantes de
   * módulo — avaliadas uma vez —, então o texto pronto ficaria no idioma do
   * primeiro carregamento e o cabeçalho não acompanharia a troca.
   */
  labelKey: string;
  numeric: boolean;
}

export interface ISortState<K extends string> {
  key: K;
  direction: SortDirection;
}

/**
 * Clicar na coluna já ordenada inverte o sentido; clicar em outra começa pelo
 * sentido **útil** dela.
 *
 * Número começa decrescente — ninguém abre um ranking para ver o pior — e texto
 * começa crescente, que é a ordem alfabética que se espera de uma coluna de
 * nomes.
 */
export function nextSortState<K extends string>(
  state: ISortState<K>,
  column: ISortColumn<K>
): ISortState<K> {
  if (state.key === column.key) {
    return { key: state.key, direction: state.direction === 'desc' ? 'asc' : 'desc' };
  }

  return { key: column.key, direction: column.numeric ? 'desc' : 'asc' };
}

/**
 * O estado da ordenação para leitor de tela.
 *
 * `aria-sort` no `<th>` é o que faz a coluna ser anunciada como "ordenada,
 * decrescente" — a setinha ao lado do rótulo é invisível para quem ouve a
 * tabela.
 */
export function ariaSortOf<K extends string>(
  state: ISortState<K>,
  column: ISortColumn<K>
): 'ascending' | 'descending' | 'none' {
  if (state.key !== column.key) return 'none';

  return state.direction === 'asc' ? 'ascending' : 'descending';
}

/**
 * O multiplicador que inverte um comparador escrito num sentido só.
 *
 * Os comparadores das telas são todos **decrescentes** (negativo põe `a` na
 * frente); escrever os dois sentidos dobraria o número de casos e deixaria uma
 * coluna com a inversão errada sem ninguém perceber.
 */
export function sortFactor(direction: SortDirection): 1 | -1 {
  return direction === 'asc' ? -1 : 1;
}
