/**
 * O mínimo para abrir um perfil.
 *
 * Os números são opcionais porque nem toda origem os tem: o card de
 * transferência conhece jogador e agente, mas não rating nem ACS. O modal
 * mostra o que existe em vez de inventar zero — zero é um valor, e um perfil
 * com ACS 0 mente.
 */
export interface IPlayerProfile {
  id: string;
  nickname: string;
  agent: string;
  /** Arquivo em `assets/img/agents`, sem extensão. */
  agentAvatar: string;
  team?: string;
  teamLogo?: string;
  rank?: number;
  rating?: number;
  acs?: number;
  kd?: number;
  hs?: number;
}

/** Perfil de time, aberto a partir de um card de transferência ou de partida. */
export interface ITeamProfile {
  id: string;
  name: string;
  /** Arquivo em `assets/img/teams`, sem extensão. */
  logo: string;
}

/** Jogador no Weekly Ranking e no perfil. */
export interface IRankedPlayer extends IPlayerProfile {
  /** Estável e seguro para URL: é o que identifica o perfil aberto. */
  id: string;
  rank: number;
  nickname: string;
  /** Sigla exibida na lista compacta. */
  team: string;
  /** Arquivo em `assets/img/teams`, sem extensão. */
  teamLogo: string;
  /** Agente mais jogado na semana. */
  agent: string;
  /**
   * Arquivo em `assets/img/agents`, sem extensão.
   *
   * O diretório ainda não existe — o fallback de iniciais não é defensivo, é o
   * caminho normal hoje. Ver `WeeklyRankingComponent.onAvatarError`.
   */
  agentAvatar: string;
  /** Rating 2.0, estilo HLTV. Uma casa a mais que o ACS de propósito. */
  rating: number;
  /** Average Combat Score. */
  acs: number;
  kd: number;
  /** Headshot %, inteiro. */
  hs: number;
}

/** Partida em destaque no card Play Now. */
export interface ILiveMatch {
  id: string;
  league: string;
  /** Mapa atual, para dar contexto ao placar. */
  map: string;
  mapNumber: number;
  home: ILiveMatchTeam;
  away: ILiveMatchTeam;
}

export interface ILiveMatchTeam {
  name: string;
  /** Arquivo em `assets/img/teams`, sem extensão. */
  logo: string;
  score: number;
}
