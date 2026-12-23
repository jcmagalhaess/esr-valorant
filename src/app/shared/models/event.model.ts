import { normalizeIso } from '../utils/format-date';
import { ITeamRef } from './team.model';

export type BracketStatus = 'done' | 'live' | 'scheduled';

/**
 * Um confronto do chaveamento.
 *
 * `teamA`/`teamB` são anuláveis porque a chave existe antes dos classificados:
 * a final está desenhada desde o primeiro dia, com as duas vagas em aberto. É
 * isso que permite palpitar numa rodada futura — o Pick'em precisa da casa
 * vazia para oferecer o vencedor do jogo anterior.
 */
export interface IBracketMatch {
  id: string;
  /** Casa com `IMatch.id` quando a partida está na agenda. */
  matchId: string | null;
  teamA: ITeamRef | null;
  teamB: ITeamRef | null;
  scoreA: number;
  scoreB: number;
  /** `null` enquanto não terminou. É o que distingue "0-0 marcado" de "0-0 jogado". */
  winnerId: string | null;
  status: BracketStatus;
  date: string;
}

/**
 * A que metade da chave a rodada pertence.
 *
 * É o que separa as colunas na tela: chave dupla desenha a superior em cima, a
 * inferior embaixo, e a grande final sozinha à direita, ligada às duas. Sem
 * este campo a ordem das rodadas seria a única pista, e uma Lower Final
 * apareceria no meio da Upper.
 */
export type BracketSection = 'upper' | 'lower' | 'final';

export interface IBracketRound {
  id: string;
  /** `Upper Semifinals`, `Lower Final`, `Grand Final`. */
  label: string;
  section: BracketSection;
  matches: readonly IBracketMatch[];
}

/** Resultado de uma série, para a coluna de forma. */
export type SeriesOutcome = 'win' | 'loss';

/**
 * Uma linha do quadro de posições.
 *
 * `previousPosition` é a posição **na rodada anterior**, e não um delta já
 * calculado: guardando as duas posições a tela pode mostrar a seta, o número e
 * a posição antiga, e quem recalcular não precisa confiar numa subtração feita
 * na origem.
 */
export interface IStandingRow {
  team: ITeamRef;
  position: number;
  /** `null` na primeira rodada — aí não existe variação, e não é "manteve". */
  previousPosition: number | null;
  wins: number;
  losses: number;
  mapWins: number;
  mapLosses: number;
  /** Saldo de rounds. Negativo é legítimo e precisa chegar à tela com o sinal. */
  roundDiff: number;
  /** Últimas séries, da mais recente para a mais antiga. */
  form: readonly SeriesOutcome[];
  /** Dentro da zona de classificação — a faixa azul da tabela. */
  qualified: boolean;
}

/** Variação de posição, já resolvida para o que a tabela desenha. */
export interface IPositionMove {
  direction: 'up' | 'down' | 'same' | 'new';
  /** Quantas posições, sempre positivo. `0` em `same` e `new`. */
  amount: number;
}

/**
 * Subir é **diminuir** o número da posição.
 *
 * Inverter isto é o erro clássico da coluna de variação, e ele passa
 * despercebido porque a seta continua aparecendo — só aponta para o lado
 * errado. Por isso a conta mora aqui, com teste, e não num `*ngIf` do template.
 *
 * Recebe só os dois campos de posição, e não a linha inteira: o Global Ranking
 * de times desenha a mesma seta a partir de outro tipo, e duplicar a conta lá
 * é exatamente como a inversão entraria pela porta dos fundos.
 */
export function positionMove(
  row: Pick<IStandingRow, 'position' | 'previousPosition'>
): IPositionMove {
  if (row.previousPosition === null) return { direction: 'new', amount: 0 };

  const delta = row.previousPosition - row.position;

  if (delta === 0) return { direction: 'same', amount: 0 };

  return { direction: delta > 0 ? 'up' : 'down', amount: Math.abs(delta) };
}

/** Um nome em destaque na aba de estatísticas do torneio. */
export interface IEventLeader {
  playerId: string;
  nickname: string;
  agent: string;
  /** Chave do agente para `agentAvatar()` — o nome em minúsculas. */
  agentAvatar: string;
  team: ITeamRef;
  rating: number;
  acs: number;
  kd: number;
  /** Séries contadas na média — a tela não promete amostra que não tem. */
  series: number;
}

export interface IEventTeam extends ITeamRef {
  /** Semente. `0` quando o torneio não usa seeding. */
  seed: number;
  /** `1`, `2`, `3`… quando já há resultado; `null` enquanto o time está vivo. */
  placement: number | null;
}

/**
 * O torneio como uma lista o mostra: o suficiente para navegar até ele.
 *
 * Tipo próprio, e não `IEventDetail` recortado: a sidebar monta quatro desses
 * em toda tela do remote, e carregar chaveamento, tabela e líderes para
 * escrever um nome seria pagar o detalhe inteiro quatro vezes. Com API, é a
 * diferença entre `GET /events` e quatro `GET /events/:id`.
 */
export interface IEventSummary {
  id: string;
  name: string;
  /** Arquivo em `assets/img/events`, sem extensão. */
  logo: string;
  region: string;
  startDate: string;
  endDate: string;
  /** Já formatado com moeda — o símbolo e a casa dependem da origem, não da tela. */
  prizePool: string;
  location: string;
  /**
   * Quantas equipes, e não a lista delas.
   *
   * A grade de torneios escreve "8 equipes" e nada mais; carregar oito
   * `ITeamRef` por card para contar o tamanho do array seria pagar o detalhe
   * inteiro na lista — a mesma razão de este tipo não ser `IEventDetail`
   * recortado.
   */
  teamCount: number;
}

/**
 * Em que pé o torneio está. **Derivado do calendário, nunca armazenado.**
 *
 * Guardar o estado na origem o faria vencer sozinho: um torneio gravado como
 * "em breve" continuaria em breve durante a final. Aqui ele sai das datas e do
 * relógio único do remote (`ClockService.now()`, que amanhã é `state.now()` do
 * Host) — a mesma hora que o countdown e os cards já usam.
 */
export const EVENT_STATUSES = ['live', 'upcoming', 'finished'] as const;

export type EventStatus = (typeof EVENT_STATUSES)[number];

/** Chaves do dicionário. O texto pronto numa constante congelaria no idioma inicial. */
export const EVENT_STATUS_LABEL_KEYS: Record<EventStatus, string> = {
  live: 'events.status.live',
  upcoming: 'events.status.upcoming',
  finished: 'events.status.finished',
};

/** Valores do filtro da aba Eventos. `all` é filtro, e não estado de torneio. */
export const EVENT_STATUS_FILTERS = ['all', 'live', 'upcoming', 'finished'] as const;

export type EventStatusFilter = (typeof EVENT_STATUS_FILTERS)[number];

export const EVENT_STATUS_FILTER_LABEL_KEYS: Record<EventStatusFilter, string> = {
  all: 'events.status.all',
  ...EVENT_STATUS_LABEL_KEYS,
};

const DAY_MS = 24 * 60 * 60_000;

/**
 * `''` e data que o `Date` não entende valem o mesmo: calendário desconhecido.
 *
 * A normalização de data sem hora vem de `normalizeIso`, a mesma que
 * `format-date.ts` aplica ao exibir — ver o porquê lá. Ter a regra nos dois
 * lugares era o que fazia o período escrito no card discordar do badge de
 * estado ao lado dele: um lia `2026-08-25` como meia-noite local, o outro como
 * meia-noite UTC.
 */
function instantOf(iso: string): number | null {
  if (iso === '') return null;

  const time = new Date(normalizeIso(iso)).getTime();

  return Number.isNaN(time) ? null : time;
}

/**
 * Há calendário publicado nesta data?
 *
 * Existe para que o período escrito no card e o estado dele respondam à **mesma
 * pergunta**. `eventStatus` já trata data ilegível como calendário ausente; sem
 * este predicado, quem formata a data olhava só para `''` e uma data corrompida
 * virava `-- – --` ocupando a linha inteira do card — ao lado de um badge que
 * tinha acabado de decidir que não havia calendário nenhum.
 */
export function isKnownDate(iso: string): boolean {
  return instantOf(iso) !== null;
}

/**
 * O estado do torneio agora.
 *
 * Três decisões que não são óbvias:
 *
 * 1. **`endDate` é um dia, não um instante.** `2026-08-25` vira meia-noite do
 *    dia 25, e comparar direto marcaria o torneio como encerrado durante a
 *    final. Por isso o dia inteiro conta — daí o `+ DAY_MS`.
 * 2. **Sem calendário publicado, o torneio está em andamento.** É o único
 *    estado que não promete nada: "finalizado" afirmaria que acabou e "em
 *    breve" afirmaria que não começou, e nenhum dos dois se sabe. Mesma
 *    política do `:filter` desconhecido — degrada, não some da lista.
 * 3. **Encerrado vence começado.** Datas invertidas na origem são dado
 *    corrompido; entre as duas leituras possíveis, a que não anuncia um
 *    torneio futuro como ao vivo é a menos errada.
 */
export function eventStatus(
  period: Pick<IEventSummary, 'startDate' | 'endDate'>,
  now: Date
): EventStatus {
  const start = instantOf(period.startDate);
  const end = instantOf(period.endDate);
  const instant = now.getTime();

  if (end !== null && instant >= end + DAY_MS) return 'finished';
  if (start !== null && instant < start) return 'upcoming';

  return 'live';
}

export interface IEventDetail {
  id: string;
  name: string;
  /** Arquivo em `assets/img/events`, sem extensão. */
  logo: string;
  /** Já formatado com moeda — o símbolo e a casa dependem da origem, não da tela. */
  prizePool: string;
  location: string;
  /** `Americas`, `EMEA`, `Internacional`. Texto, e não a `MatchRegion` da agenda:
   *  um major internacional não é nenhuma das regiões do filtro. */
  region: string;
  /** `Dupla eliminação · Bo3`, como a imprensa escreve. */
  format: string;
  startDate: string;
  endDate: string;
  teams: readonly IEventTeam[];
  /** Da rodada mais antiga para a mais nova: é a ordem em que o bracket é lido. */
  bracket: readonly IBracketRound[];
  /** Já ordenado por posição. Vazio em torneio que não publica tabela. */
  standings: readonly IStandingRow[];
  /** Já ordenado por rating. Vazio enquanto nenhuma série do torneio terminou. */
  leaders: readonly IEventLeader[];
}

/** Palpite do Pick'em: id do confronto → id do time escolhido. */
export type PickemPicks = Readonly<Record<string, string>>;

export interface IPickemScore {
  /** Palpites já decididos e certos. */
  correct: number;
  /** Palpites já decididos — certos mais errados. O que ainda não jogou não conta. */
  decided: number;
  /** Total de palpites feitos, incluindo os pendentes. */
  picked: number;
  /** Confrontos em que ainda dá para palpitar. */
  open: number;
}

export function allBracketMatches(event: IEventDetail): IBracketMatch[] {
  return event.bracket.flatMap((round) => [...round.matches]);
}

/**
 * O confronto que decide o título.
 *
 * A rodada marcada como `final`, e não "a última da lista": a ordem do array
 * vem da origem, e uma Lower Final mandada por último faria o resumo do
 * Pick'em anunciar campeão quem nem chegou à decisão. Sem rodada `final`,
 * devolve o último confronto da última rodada — é o que um torneio de
 * eliminação simples tem.
 */
export function finalMatch(event: IEventDetail): IBracketMatch | null {
  const decider = event.bracket.find((round) => round.section === 'final');
  const rounds = decider ? [decider] : event.bracket.slice(-1);
  const matches = rounds.flatMap((round) => [...round.matches]);

  return matches[matches.length - 1] ?? null;
}

/**
 * O campeão que a pessoa palpitou: o time escolhido na decisão.
 *
 * Passa por `isValidPick` porque o palpite vem do `localStorage` — que
 * federado é o **do Host**, e aceita escrita de qualquer script da página. Um
 * id forjado viraria nome e logo no resumo sem esta checagem.
 */
export function pickedChampion(event: IEventDetail, picks: PickemPicks): ITeamRef | null {
  const decider = finalMatch(event);

  if (decider === null) return null;

  const teamId = picks[decider.id];

  if (teamId === undefined || !isValidPick(decider, teamId)) return null;

  return decider.teamA?.id === teamId ? decider.teamA : decider.teamB;
}

/**
 * Um confronto só aceita palpite enquanto não começou.
 *
 * **Isto é regra de interface, não de integridade.** O estado vem do cliente e
 * o relógio também; quem garante que ninguém palpita numa partida já decidida
 * é o servidor, quando existir. O que esta função evita é o caso honesto — a
 * aba aberta desde ontem, com o bracket desatualizado na tela — e não a
 * fraude, que precisa de carimbo do lado de lá.
 */
export function isPickable(match: IBracketMatch): boolean {
  return match.status === 'scheduled' && match.teamA !== null && match.teamB !== null;
}

/**
 * Só times que estão no confronto podem ser escolhidos.
 *
 * O palpite sobrevive em `localStorage`, que federado é o **do Host** e aceita
 * escrita de qualquer script da página. Validar na leitura é o que impede um
 * valor forjado de virar `[src]`, rótulo ou acerto no placar.
 */
export function isValidPick(match: IBracketMatch, teamId: string): boolean {
  return match.teamA?.id === teamId || match.teamB?.id === teamId;
}

/** Remove palpite órfão, inválido ou já impossível. Roda na leitura, sempre. */
export function sanitizePicks(event: IEventDetail, picks: PickemPicks): PickemPicks {
  const byId = new Map(allBracketMatches(event).map((match) => [match.id, match]));
  const clean: Record<string, string> = {};

  for (const [matchId, teamId] of Object.entries(picks)) {
    const match = byId.get(matchId);

    if (match && isValidPick(match, teamId)) clean[matchId] = teamId;
  }

  return clean;
}

export function scorePickem(event: IEventDetail, picks: PickemPicks): IPickemScore {
  const matches = allBracketMatches(event);
  let correct = 0;
  let decided = 0;
  let picked = 0;
  let open = 0;

  for (const match of matches) {
    if (isPickable(match)) open += 1;

    const pick = picks[match.id];

    if (pick === undefined) continue;

    picked += 1;

    // Palpite em partida não terminada não é erro, é pendência — contá-lo como
    // errado faria o placar começar em 0/8 e só subir, punindo quem palpita cedo.
    if (match.winnerId === null) continue;

    decided += 1;
    if (match.winnerId === pick) correct += 1;
  }

  return { correct, decided, picked, open };
}
