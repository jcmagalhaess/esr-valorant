import { ITeamRef } from '../../../shared/models/team.model';
import { ITrophy, TrophyKind } from '../../../shared/models/trophy.model';
import { asArray, asId, asNumber, asOneOf, asString, clamp, get } from '../../../shared/utils/guards';

/**
 * Adapters: a fronteira entre dado cru e tipo de domínio.
 *
 * Hoje a entrada vem de fixture tipado, então nada aqui falha em produção. Não
 * são código morto por isso: estão **no caminho** — o serviço passa o fixture
 * por eles antes de qualquer componente ver o dado —, e no dia em que a origem
 * virar `HttpClient` o fixture é apagado e o adapter fica, já exercitado pelos
 * specs com payload hostil. O inverso, escrever a validação depois com as
 * telas montadas sobre tipos que mentem, custa muito mais caro.
 *
 * Regra única: entrada inválida vira `null` (o item some da lista) ou cai no
 * default (o campo some da tela). Nenhum adapter lança — um troféu torto não
 * pode derrubar o perfil inteiro.
 */

export function toTeamRef(value: unknown): ITeamRef | null {
  const id = asId(get(value, 'id'));
  const name = asString(get(value, 'name'));

  // Sem `id` não dá para abrir o time, e sem nome não dá para desenhá-lo.
  // Um ref pela metade viraria um botão clicável que não leva a lugar nenhum.
  if (id === null || name === '') return null;

  // `logo` vazio é aceitável: o `val-avatar` cai nas iniciais, que hoje é o
  // caminho normal — metade dos times não tem arquivo em `assets/img/teams`.
  return { id, name, logo: asId(get(value, 'logo')) ?? '' };
}

const TROPHY_KINDS: readonly TrophyKind[] = ['champion', 'runner-up', 'mvp'];

/** Ano fora desta janela é dado corrompido, não história: Valorant é de 2020. */
const FIRST_YEAR = 2020;
const LAST_YEAR = 2100;

export function toTrophy(value: unknown): ITrophy | null {
  const id = asId(get(value, 'id'));
  const event = asString(get(value, 'event'));

  if (id === null || event === '') return null;

  return {
    id,
    event,
    year: clamp(Math.trunc(asNumber(get(value, 'year'), FIRST_YEAR)), FIRST_YEAR, LAST_YEAR),
    kind: asOneOf(get(value, 'kind'), TROPHY_KINDS, 'champion'),
    logo: asId(get(value, 'logo')) ?? '',
  };
}

export function toTrophies(value: unknown): ITrophy[] {
  return asArray(value, toTrophy);
}

/** Percentual exibido em barra. Fora de 0–100 a barra vazaria do trilho. */
export function toPercent(value: unknown): number {
  return clamp(Math.round(asNumber(value)), 0, 100);
}

/** Posição de ranking. `0` não existe, e negativo desenharia "#-3". */
export function toRank(value: unknown, fallback = 1): number {
  return Math.max(Math.trunc(asNumber(value, fallback)), 1);
}
