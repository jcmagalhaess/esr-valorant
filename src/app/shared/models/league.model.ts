export interface ILeague {
  /**
   * Vira filtro ativo e, um dia, segmento de URL. Minúsculas, dígitos e hífen,
   * a mesma forma que `isSafeRouteSegment` exige no contrato com o Host.
   */
  id: string;
  label: string;
}

/**
 * Ligas filtráveis na sidebar.
 *
 * Lista fechada e exportada: é ela que valida um `id` vindo de fora antes de
 * virar filtro, em vez de indexar um objeto com o valor recebido.
 */
export const LEAGUES: readonly ILeague[] = [
  { id: 'vct-americas', label: 'VCT Americas' },
  { id: 'vct-emea', label: 'VCT EMEA' },
  { id: 'vct-pacific', label: 'VCT Pacific' },
  { id: 'vct-china', label: 'VCT China' },
  { id: 'masters', label: 'Masters' },
] as const;

export function isLeagueId(value: string): boolean {
  return LEAGUES.some((league) => league.id === value);
}
