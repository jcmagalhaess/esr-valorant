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

export interface IBracketRound {
  id: string;
  /** `Quartas`, `Semifinal`, `Final`. */
  label: string;
  matches: readonly IBracketMatch[];
}

export interface IEventTeam extends ITeamRef {
  /** Semente. `0` quando o torneio não usa seeding. */
  seed: number;
  /** `1`, `2`, `3`… quando já há resultado; `null` enquanto o time está vivo. */
  placement: number | null;
}

export interface IEventDetail {
  id: string;
  name: string;
  /** Arquivo em `assets/img/events`, sem extensão. */
  logo: string;
  /** Já formatado com moeda — o símbolo e a casa dependem da origem, não da tela. */
  prizePool: string;
  location: string;
  startDate: string;
  endDate: string;
  teams: readonly IEventTeam[];
  /** Da rodada mais antiga para a mais nova: é a ordem em que o bracket é lido. */
  bracket: readonly IBracketRound[];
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
