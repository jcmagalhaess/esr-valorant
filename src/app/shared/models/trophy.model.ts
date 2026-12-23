/**
 * Conquista exibida na prateleira do topo, de jogador ou de time.
 *
 * Um tipo só para os dois porque a prateleira é a mesma peça: o troféu de
 * Champions na página do time e na do jogador que o levantou é o mesmo
 * evento, e duplicar o modelo faria as duas telas divergirem no dia em que
 * alguém acrescentasse um campo.
 */
export type TrophyKind = 'champion' | 'runner-up' | 'mvp';

export interface ITrophy {
  id: string;
  /** Nome do campeonato. Texto puro — vai para a tela por interpolação. */
  event: string;
  year: number;
  kind: TrophyKind;
  /** Arquivo em `assets/img/events`, sem extensão. Vazio cai nas iniciais. */
  logo: string;
}

/**
 * Chaves do badge. Os rótulos no dicionário são curtos porque cabem sob um
 * ícone de 2.5rem — "Vice-campeão" por extenso quebraria a prateleira em duas
 * linhas, e o espanhol `Subcampeón` já está no limite (ver o relatório).
 */
export const TROPHY_LABEL_KEYS: Record<TrophyKind, string> = {
  champion: 'trophy.kinds.champion',
  'runner-up': 'trophy.kinds.runnerUp',
  mvp: 'trophy.kinds.mvp',
};

/**
 * Ordem de exibição: título primeiro, MVP depois.
 *
 * A prateleira é lida da esquerda para a direita e o que define um currículo é
 * o título. Dentro do mesmo tipo, mais recente primeiro.
 */
const RANK: Record<TrophyKind, number> = { champion: 0, 'runner-up': 1, mvp: 2 };

export function sortTrophies(trophies: readonly ITrophy[]): ITrophy[] {
  return [...trophies].sort(
    (a, b) => RANK[a.kind] - RANK[b.kind] || b.year - a.year
  );
}
