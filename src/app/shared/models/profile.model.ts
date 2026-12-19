/**
 * Referência ao perfil aberto na camada.
 *
 * Guarda **id**, e não o objeto do perfil. Quem empilha é um card de
 * transferência, uma linha de scoreboard ou uma tira de elenco, e cada um
 * conhece um recorte diferente do jogador — empilhar o objeto faria o mesmo
 * perfil abrir completo vindo de um lugar e pela metade vindo de outro. Com o
 * id, o modal sempre busca o detalhe inteiro no `CatalogService`.
 */
export type ProfileRef =
  | { readonly kind: 'player'; readonly id: string }
  | { readonly kind: 'team'; readonly id: string; readonly splitId: string | null };

/**
 * Teto da pilha de navegação entre perfis.
 *
 * Jogador → Time → Jogador → Time é um ciclo natural e sem fim: a pilha
 * cresceria enquanto a pessoa clicasse, segurando referência de tudo por onde
 * passou. Doze passos é mais fundo do que alguém volta na prática, e o excesso
 * descarta a base — perder o começo de uma trilha de treze é melhor que
 * crescer sem limite.
 */
export const PROFILE_STACK_LIMIT = 12;

export function sameProfile(a: ProfileRef, b: ProfileRef): boolean {
  return a.kind === b.kind && a.id === b.id;
}
