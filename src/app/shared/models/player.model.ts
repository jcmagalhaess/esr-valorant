import { MatchRegion } from '../../features/schedule/models/match.model';
import { IPlayerStats } from './stats.model';
import { ITeamRef } from './team.model';
import { ITrophy } from './trophy.model';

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
  /** Chave do agente para `agentAvatar()` — o nome em minúsculas. */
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
  /**
   * O id do time, que é o que abre o perfil dele.
   *
   * Separado da sigla de propósito: `LEV` cabe na coluna e não identifica nada
   * — a tabela de Statistics precisa dos dois, um para desenhar e outro para
   * navegar. Vazio quando a origem não disse de que time o jogador é, e aí a
   * célula não vira botão.
   */
  teamId: string;
  /** Nome por extenso, para a coluna larga e para o rótulo acessível do botão. */
  teamName: string;
  /** Arquivo em `assets/img/teams`, sem extensão. */
  teamLogo: string;
  /**
   * A região do **clube**, e não a do jogador.
   *
   * Serve ao filtro (os chips do shell recortam por circuito, que é atributo do
   * clube) e **não deve ser exibida como fato da pessoa** — para isso há
   * `country`. A diferença aparece sozinha na primeira transferência: um
   * brasileiro que assina com a FNATIC vira "EMEA" sem deixar de ser
   * brasileiro.
   */
  region: MatchRegion;
  /** Nacionalidade — da pessoa, e por isso estável. `''` quando a origem não sabe. */
  country: string;
  /** Agente mais jogado na semana. */
  agent: string;
  /**
   * Chave do agente para `agentAvatar()` — o nome em minúsculas.
   *
   * O retrato vem da CDN oficial, então ele pode faltar por CSP do Host, por
   * rede ou por agente novo fora da tabela. O fallback de iniciais continua
   * sendo caminho normal, não defesa decorativa. Ver
   * `WeeklyRankingComponent.onAvatarError`.
   */
  agentAvatar: string;
  /** Rating 2.0, estilo HLTV. Uma casa a mais que o ACS de propósito. */
  rating: number;
  /** Average Combat Score. */
  acs: number;
  kd: number;
  /** Average Damage per Round, inteiro. */
  adr: number;
  /** KAST %, inteiro. */
  kast: number;
  /** Headshot %, inteiro. */
  hs: number;
}

/** Uma passagem por time, na aba Carreira. */
export interface ICareerEntry {
  team: ITeamRef;
  /** Ano de entrada. Ano, e não data: é a granularidade que a linha mostra. */
  from: number;
  /** `null` enquanto é o time atual — a tela escreve "atual", não um ano chutado. */
  to: number | null;
  role: string;
}

/** Linha da aba Partidas Recentes. */
export interface IPlayerRecentMatch {
  /** Casa com `IMatch.id` quando a partida está na agenda: é o que liga Jogador → Match Center. */
  matchId: string;
  date: string;
  opponent: ITeamRef;
  result: 'win' | 'loss';
  score: string;
  map: string;
  /** Rating do jogador **naquela** partida, não o acumulado. */
  rating: number;
}

/**
 * Perfil completo, o que o modal de detalhe consome.
 *
 * Separado de `IPlayerProfile` de propósito: aquele é o mínimo que um card de
 * transferência conhece, e exigir dele troféus e carreira faria todo card ter
 * que carregar o perfil inteiro só para abrir. O modal recebe o `id` e busca
 * o detalhe; o card continua barato.
 */
export interface IPlayerDetail {
  id: string;
  nickname: string;
  /** Nome civil, sob o nick, como no HLTV. */
  realName: string;
  /**
   * Nacionalidade. **Não há `region` aqui**, de propósito: região é do clube, e
   * o clube já está em `team`, clicável. Um campo de região no perfil da pessoa
   * dizia que um brasileiro na FNATIC é "EMEA", e mudava sozinho na primeira
   * transferência sem nada sobre ele ter mudado.
   */
  country: string;
  /** Agente mais jogado. */
  agent: string;
  agentAvatar: string;
  age: number;
  /** `null` para free agent — e aí o cabeçalho não desenha um time clicável que não existe. */
  team: ITeamRef | null;
  stats: IPlayerStats;
  trophies: readonly ITrophy[];
  recent: readonly IPlayerRecentMatch[];
  career: readonly ICareerEntry[];
}

/**
 * Funções, por agente.
 *
 * O agente mais jogado é o que as origens têm; a função sai dele — é a mesma
 * dedução que um leitor faz ao ver "Jett" ao lado de um nome. Agente fora do
 * mapa cai em "Flex", que é honesto: não sabemos.
 */
const ROLE_BY_AGENT: Record<string, string> = {
  Jett: 'Duelista',
  Raze: 'Duelista',
  Neon: 'Duelista',
  Omen: 'Controlador',
  Viper: 'Controlador',
  Astra: 'Controlador',
  Killjoy: 'Sentinela',
  Cypher: 'Sentinela',
  Sage: 'Sentinela',
  Sova: 'Iniciador',
  Skye: 'Iniciador',
  Breach: 'Iniciador',
  Fade: 'Iniciador',
};

export function roleForAgent(agent: string): string {
  // `Object.hasOwn`, e não indexar direto: `agent` é texto livre da origem
  // (`asString`, sem forma fechada), e `ROLE_BY_AGENT['constructor']` devolve
  // uma função do prototype — truthy, então o `??` não a pega, e ela sairia
  // escrita no lugar da função do jogador. Mesma política de `agentAvatar()`.
  return Object.hasOwn(ROLE_BY_AGENT, agent) ? ROLE_BY_AGENT[agent] : 'Flex';
}

/**
 * Os agentes de uma função, derivados do mesmo mapa.
 *
 * Derivado, e não uma segunda tabela: duas listas da mesma relação divergem no
 * primeiro agente novo, e aí "Duelista" passaria a oferecer um controlador.
 * Função desconhecida devolve lista vazia, e quem chama fica com o agente que
 * já tinha.
 */
export function agentsForRole(role: string): string[] {
  return Object.keys(ROLE_BY_AGENT).filter((agent) => ROLE_BY_AGENT[agent] === role);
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
