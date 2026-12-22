export interface ILeague {
  /**
   * Vira filtro ativo e, um dia, segmento de URL. Minúsculas, dígitos e hífen,
   * a mesma forma que `isSafeRouteSegment` exige no contrato com o Host.
   */
  id: string;
  label: string;
  /**
   * Região da liga, à direita do nome.
   *
   * Campo próprio, e não um pedaço do `label`: "VCT Americas" e "Americas" são
   * duas informações, e quebrar a string para separá-las erraria em "Masters",
   * que é global.
   */
  region: string;
}

/**
 * Ligas filtráveis na sidebar.
 *
 * Lista fechada e exportada: é ela que valida um `id` vindo de fora antes de
 * virar filtro, em vez de indexar um objeto com o valor recebido.
 */
export const LEAGUES: readonly ILeague[] = [
  { id: 'vct-americas', label: 'VCT Americas', region: 'Americas' },
  { id: 'vct-emea', label: 'VCT EMEA', region: 'EMEA' },
  { id: 'vct-pacific', label: 'VCT Pacific', region: 'Pacific' },
  { id: 'vct-china', label: 'VCT China', region: 'CN' },
  { id: 'masters', label: 'Masters', region: 'Global' },
] as const;

export function isLeagueId(value: string): boolean {
  return LEAGUES.some((league) => league.id === value);
}
