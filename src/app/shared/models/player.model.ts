/** Jogador no Weekly Ranking e no perfil. */
export interface IRankedPlayer {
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
