import { MATCHES } from '../../features/schedule/data/schedule.fixture';
import { IMatchPlayer, ITeam, MatchRegion } from '../../features/schedule/models/match.model';
import { IPlayerStats } from '../../shared/models/stats.model';
import { ITeamRef, teamShort } from '../../shared/models/team.model';
import { clamp } from '../../shared/utils/guards';
import { nationalityOf } from './nationalities';

/**
 * **A lista única de jogadores.** Weekly Ranking, perfil e Match Center leem
 * daqui.
 *
 * Antes cada tela tinha a sua: o ranking declarava `aspas` com rating 1.31 e
 * ACS 267 num fixture, o perfil declarava o mesmo `aspas` com rating 1.21 e ADR
 * 162 em outro, e o scoreboard derivava um terceiro número do fixture da
 * agenda. Três fontes para a mesma pessoa, divergindo em silêncio — o leitor
 * via dois jogadores diferentes com o mesmo nick.
 *
 * Aqui há **uma** origem (as composições da agenda, que é o único dado real que
 * existe hoje) e **uma** aritmética, exportada logo abaixo. Quando o endpoint
 * chegar, este arquivo some e `CatalogService` passa a montar `IPlayerSeason` a
 * partir da resposta: as fórmulas saem junto, mas a forma — uma linha por
 * jogador, lida por todo mundo — fica.
 */

/**
 * A linha de temporada de um jogador: o acumulado que o ranking ordena e que o
 * perfil abre.
 *
 * Não confundir com `IMatchPlayer`, que é o desempenho **naquela** partida.
 * Os dois coexistem de propósito — o card da agenda mostra o jogo, o perfil
 * mostra a temporada —, e é por derivarem da mesma aritmética que não se
 * contradizem.
 */
export interface IPlayerSeason {
  id: string;
  nickname: string;
  agent: string;
  /** Chave do agente para `agentAvatar()` — o nome em minúsculas. */
  agentAvatar: string;
  team: ITeamRef;
  /** Sigla do time, para a lista compacta do ranking: `LEV`, `SEN`. */
  teamShort: string;
  /**
   * A região do **clube** em que o jogador está hoje — não a dele.
   *
   * A distinção não é preciosismo: um brasileiro que assina com a FNATIC passa
   * a competir em EMEA sem deixar de ser brasileiro. Este campo serve ao
   * **filtro** (os chips do shell recortam por circuito, que é um atributo do
   * clube) e nunca deve ser exibido como se descrevesse a pessoa. Para isso há
   * `country`.
   *
   * Sai da agenda, e não do catálogo de times: `teams.fixture` já importa este
   * arquivo, e ler o time de lá fecharia um ciclo de módulos. A partida é a
   * origem dos dois, então a resposta é a mesma.
   */
  region: MatchRegion;
  /**
   * Nacionalidade — **da pessoa**, e estável por isso.
   *
   * É o que a tabela mostra ao lado do nick. Vazio para quem não está em
   * `nationalities.ts`, e aí a tela escreve um travessão em vez de inventar.
   */
  country: string;
  /** Rating 2.1, derivado de ACS e K/D por `ratingFrom`. */
  rating: number;
  /** Average Combat Score, média das partidas do fixture. */
  acs: number;
  kd: number;
  /** Average Damage per Round, derivado do ACS por `adrFrom`. */
  adr: number;
  /** KAST %, inteiro, derivado do K/D por `kastFrom`. */
  kast: number;
  /** Headshot %, inteiro. */
  hs: number;
  /** Quantas partidas entraram na média — o perfil não promete amostra que não tem. */
  played: number;
}

/** Duas casas, sempre: `1.3000000000000003` vazaria para a tela em algum lugar. */
function round2(value: number): number {
  return Number(value.toFixed(2));
}

/**
 * Rating 2.1 a partir de ACS e K/D. **A única fórmula de rating do remote.**
 *
 * Ancorada onde o jogo ancora: ACS 200 com K/D 1.0 é a média da elite, e dá
 * exatamente 1.00. Daí para cima o ACS pesa mais que o K/D, porque é ele que
 * carrega dano, assists e plantas — um jogador de 260 de ACS decide a partida
 * mesmo trocando morte por morte.
 *
 * Serve ao acumulado do perfil e ao scoreboard de uma partida só; é o que
 * mantém "rating 1.27 contra a G2" no Match Center e "rating 1.25 na
 * temporada" no modal como duas leituras do mesmo jogador, e não duas versões
 * dele.
 */
export function ratingFrom(acs: number, kd: number): number {
  return round2(clamp(0.5 + acs / 400 + (kd - 1) * 0.25, 0.4, 2));
}

/**
 * ADR a partir do ACS.
 *
 * O ACS é dano por round **mais** bônus de abate, assist e utilitário, então o
 * ADR é sempre uma fração dele — perto de 0.62 em Valorant, não a metade
 * exata que a versão anterior usava.
 */
export function adrFrom(acs: number): number {
  return Math.round(acs * 0.62);
}

/** Abates por round. ACS 200 ≈ 0.75 KPR, que é a média de um titular. */
export function kprFrom(acs: number): number {
  return round2(clamp(0.25 + acs / 400, 0.3, 1.2));
}

/**
 * Mortes por round: KPR dividido pelo K/D, que é a própria definição de K/D.
 *
 * Derivar em vez de inventar é o que impede a coluna DPR de contradizer o K/D
 * exibido ao lado dela no mesmo card.
 */
export function dprFrom(acs: number, kd: number): number {
  return round2(clamp(kprFrom(acs) / Math.max(kd, 0.4), 0.3, 1.5));
}

/** KAST sobe com o K/D: quem troca bem sobrevive ou é trocado, que é o que a métrica conta. */
export function kastFrom(kd: number): number {
  return clamp(Math.round(62 + (kd - 1) * 22), 50, 92);
}

export function impactFrom(acs: number, kd: number): number {
  return round2(clamp(1 + (acs - 200) / 240 + (kd - 1) * 0.5, 0.4, 1.9));
}

/** Headshot %: cresce com o ACS, numa faixa que nenhum profissional estoura. */
export function hsFrom(acs: number): number {
  return clamp(Math.round(16 + (acs - 150) / 10), 12, 40);
}

/**
 * As seis estatísticas do HLTV a partir de ACS e K/D.
 *
 * É a função que o perfil consome. Nenhum componente recalcula nada: a escala
 * e a inversão do DPR moram em `stats.model`, a aritmética mora aqui, e a tela
 * só escolhe de quem são os números.
 */
export function toPlayerStats(acs: number, kd: number): IPlayerStats {
  return {
    rating: ratingFrom(acs, kd),
    dpr: dprFrom(acs, kd),
    kast: kastFrom(kd),
    impact: impactFrom(acs, kd),
    adr: adrFrom(acs),
    kpr: kprFrom(acs),
  };
}

/** Uma aparição: o desempenho e de que lado de que partida ele veio. */
export interface IAppearance {
  matchId: string;
  /** A data da partida, para o perfil não precisar voltar à agenda para achá-la. */
  date: string;
  /** Região da partida — é daqui que sai a região do jogador na tela de Statistics. */
  region: MatchRegion;
  player: IMatchPlayer;
  side: ITeam;
  opponent: ITeam;
  won: boolean;
}

/** Todo lado de toda partida, na ordem da agenda. */
const APPEARANCES: readonly IAppearance[] = MATCHES.flatMap((match) => [
  ...match.team1.roster.map((player) => ({
    matchId: match.id,
    date: match.date,
    region: match.region,
    player,
    side: match.team1,
    opponent: match.team2,
    won: match.team1.winner,
  })),
  ...match.team2.roster.map((player) => ({
    matchId: match.id,
    date: match.date,
    region: match.region,
    player,
    side: match.team2,
    opponent: match.team1,
    won: match.team2.winner,
  })),
]);

const BY_PLAYER = new Map<string, IAppearance[]>();

for (const appearance of APPEARANCES) {
  const list = BY_PLAYER.get(appearance.player.id);

  if (list === undefined) {
    BY_PLAYER.set(appearance.player.id, [appearance]);
    continue;
  }

  list.push(appearance);
}

function teamRef(side: ITeam): ITeamRef {
  return { id: side.id, name: side.name, logo: side.logo };
}

function seasonOf(appearances: readonly IAppearance[]): IPlayerSeason {
  const last = appearances[appearances.length - 1];
  const acs = Math.round(
    appearances.reduce((sum, entry) => sum + entry.player.acs, 0) / appearances.length
  );
  const kd = round2(
    appearances.reduce((sum, entry) => sum + entry.player.kd, 0) / appearances.length
  );
  const team = teamRef(last.side);

  return {
    id: last.player.id,
    nickname: last.player.nickname,
    agent: last.player.agent,
    agentAvatar: last.player.agentAvatar,
    team,
    teamShort: teamShort(team),
    region: last.region,
    country: nationalityOf(last.player.id),
    rating: ratingFrom(acs, kd),
    acs,
    kd,
    // Derivados pelas mesmas funções que o perfil usa. Declarar ADR e KAST aqui
    // à mão era o caminho para a tabela de Statistics mostrar um ADR e o modal
    // do mesmo jogador mostrar outro — o bug que este arquivo existe para
    // fechar, repetido em duas colunas novas.
    adr: adrFrom(acs),
    kast: kastFrom(kd),
    hs: hsFrom(acs),
    played: appearances.length,
  };
}

/**
 * Ordenado por rating, do melhor para o pior.
 *
 * O ranking semanal é um `slice` disto, e não uma lista escrita à mão: assim
 * ninguém entra no top 5 por ter sido digitado lá, e mexer num ACS da agenda
 * reordena o ranking junto — que é o comportamento que uma API teria.
 */
export const PLAYER_SEASONS: readonly IPlayerSeason[] = [...BY_PLAYER.values()]
  .map(seasonOf)
  .sort((a, b) => b.rating - a.rating || a.nickname.localeCompare(b.nickname));

const SEASON_BY_ID = new Map(PLAYER_SEASONS.map((season) => [season.id, season]));

export function findPlayerSeason(id: string): IPlayerSeason | null {
  return SEASON_BY_ID.get(id) ?? null;
}

export function appearancesOf(playerId: string): readonly IAppearance[] {
  return BY_PLAYER.get(playerId) ?? [];
}

/**
 * O desempenho de um jogador **numa** partida.
 *
 * É o que mantém a linha de "Partidas Recentes" do perfil e a linha do
 * scoreboard do Match Center mostrando o mesmo rating para o mesmo jogo.
 */
export function findPerformance(matchId: string, playerId: string): IMatchPlayer | null {
  return appearancesOf(playerId).find((entry) => entry.matchId === matchId)?.player ?? null;
}

/**
 * Forma crua do ranking, como um endpoint devolveria — é o que o adapter valida.
 *
 * Sem `limit` devolve a lista inteira: é assim que a tela de Statistics pede a
 * tabela completa, enquanto a sidebar continua pedindo cinco. Uma segunda
 * origem só para a tabela grande recriaria a divergência que este arquivo
 * fechou.
 *
 * `teamId` e `teamName` vão junto da sigla porque a linha é **clicável**: a
 * sigla cabe na coluna, mas não abre perfil nenhum — `LEV` não é um id.
 */
export function rankingPayload(limit: number = PLAYER_SEASONS.length): unknown {
  return PLAYER_SEASONS.slice(0, Math.max(limit, 0)).map((season, index) => ({
    id: season.id,
    rank: index + 1,
    nickname: season.nickname,
    team: season.teamShort,
    teamId: season.team.id,
    teamName: season.team.name,
    teamLogo: season.team.logo,
    region: season.region,
    country: season.country,
    agent: season.agent,
    agentAvatar: season.agentAvatar,
    rating: season.rating,
    acs: season.acs,
    kd: season.kd,
    adr: season.adr,
    kast: season.kast,
    hs: season.hs,
  }));
}
