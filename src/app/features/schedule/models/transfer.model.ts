/**
 * `free-agent` é um estado, e não "sem time": um jogador pode sair de um time
 * e virar free agent (`to` nulo) ou ser contratado estando livre (`from`
 * nulo). Separar isso do par oficial/rumor é o que deixa o filtro ser uma
 * comparação direta, como em `MatchStatus`.
 */
export type TransferStatus = 'official' | 'rumor' | 'free-agent';

export interface ITransferTeam {
  id: string;
  name: string;
  /** Arquivo em `assets/img/teams`, sem extensão. */
  logo: string;
}

export interface ITransferPlayer {
  id: string;
  nickname: string;
  agent: string;
  /** Chave do agente para `agentAvatar()` — o nome em minúsculas. */
  agentAvatar: string;
}

export interface ITransfer {
  id: string;
  status: TransferStatus;
  /** ISO local, sem offset — mesmo critério de `IMatch.date`. */
  date: string;
  player: ITransferPlayer;
  /** Nulo quando o jogador estava livre. */
  from: ITransferTeam | null;
  /** Nulo quando o jogador virou free agent. */
  to: ITransferTeam | null;
  /**
   * Nota curta da imprensa. Texto puro, **nunca** HTML: vai para a tela por
   * interpolação, que é quem escapa.
   */
  note?: string;
}

/** Valores aceitos pelos chips do carrossel, na ordem em que aparecem. */
export const TRANSFER_FILTERS = ['all', 'official', 'rumor', 'free-agent'] as const;

export type TransferFilter = (typeof TRANSFER_FILTERS)[number];

/**
 * Chaves do dicionário, e não os rótulos. Constante de módulo é avaliada uma
 * vez: com o texto pronto, trocar de idioma deixaria os chips para trás.
 */
export const TRANSFER_STATUS_LABEL_KEYS: Record<TransferStatus, string> = {
  official: 'schedule.transfers.filters.official',
  rumor: 'schedule.transfers.filters.rumor',
  'free-agent': 'schedule.transfers.filters.freeAgent',
};

export const TRANSFER_FILTER_LABEL_KEYS: Record<TransferFilter, string> = {
  all: 'schedule.transfers.filters.all',
  ...TRANSFER_STATUS_LABEL_KEYS,
};

export function isTransferFilter(value: string): value is TransferFilter {
  return (TRANSFER_FILTERS as readonly string[]).includes(value);
}

/**
 * Filtro por status.
 *
 * A checagem da lista fechada vem antes de qualquer comparação, pelo mesmo
 * motivo de `filterMatches`: valor desconhecido mostra tudo, e `constructor`
 * ou `__proto__` não têm como se passar por filtro válido.
 */
export function filterTransfers(transfers: readonly ITransfer[], filter: string): ITransfer[] {
  if (!isTransferFilter(filter) || filter === 'all') return [...transfers];

  return transfers.filter((transfer) => transfer.status === filter);
}
