import { computed, Injectable, signal } from '@angular/core';
import {
  REGION_FILTERS,
  RegionFilter,
} from '../../features/schedule/models/match.model';
import {
  isTransferFilter,
  TransferFilter,
} from '../../features/schedule/models/transfer.model';
import { isLeagueId } from '../../shared/models/league.model';
import { IPlayerProfile, ITeamProfile } from '../../shared/models/player.model';

/**
 * Teto de tamanho da busca, espelhando `LIMITS.searchQueryMaxLength` do
 * `@esr/host-contract`. Repetido como número porque o pacote ainda não é
 * dependência deste remote; quando for, importe a constante e apague esta.
 */
const SEARCH_MAX_LENGTH = 128;

/**
 * C0 e C1, marcas bidi (LRM/RLM, embeddings, overrides, isolates) e os
 * separadores de linha Unicode que o bloco C0 não cobre.
 *
 * Montado por escapes, e não com os caracteres literais: eles são invisíveis
 * num editor, e um `git diff` sobre eles não diz nada a quem revisa.
 */
const INVISIBLE = new RegExp(
  '[\\u0000-\\u001F\\u007F-\\u009F\\u200E\\u200F\\u202A-\\u202E\\u2066-\\u2069\\u2028\\u2029]',
  'g'
);

const WHITESPACE_RUN = /\s+/g;

/**
 * Estado do shell deste remote: busca, ligas filtradas e perfil aberto.
 *
 * **Este serviço é a emenda com o Host.** Pelo contrato, `searchQuery` e o tema
 * pertencem ao Host e chegam por `ESR_HOST_CONTEXT`. Como `@esr/host-contract`
 * ainda não é dependência daqui — e a topbar do Host ainda não tem campo de
 * busca —, o estado vive localmente. Quando o contrato entrar, troca-se a fonte
 * dos signals aqui dentro e nenhum componente muda: eles já consomem
 * `Signal<T>` read-only, no mesmo sentido único de escrita que o contrato exige.
 */
@Injectable({ providedIn: 'root' })
export class ShellStateService {
  private readonly _searchQuery = signal('');
  private readonly _leagues = signal<readonly string[]>([]);
  private readonly _region = signal<RegionFilter>('all');
  private readonly _transferFilter = signal<TransferFilter>('all');
  private readonly _spoilerFree = signal(false);
  private readonly _openPlayer = signal<IPlayerProfile | null>(null);
  private readonly _openTeam = signal<ITeamProfile | null>(null);

  public readonly searchQuery = this._searchQuery.asReadonly();
  public readonly leagues = this._leagues.asReadonly();
  public readonly region = this._region.asReadonly();
  public readonly transferFilter = this._transferFilter.asReadonly();
  public readonly spoilerFree = this._spoilerFree.asReadonly();
  public readonly openPlayer = this._openPlayer.asReadonly();
  public readonly openTeam = this._openTeam.asReadonly();

  public readonly hasActiveFilters = computed(
    () =>
      this._searchQuery().length > 0 ||
      this._leagues().length > 0 ||
      this._region() !== 'all' ||
      this._transferFilter() !== 'all'
  );

  /**
   * Normaliza na entrada, como o Host faria antes de publicar no estado.
   *
   * Só o invisível sai: `<` digitado numa busca é texto, não ataque — quem
   * escapa HTML é a interpolação do Angular, no render. O corte de tamanho
   * impede que a busca vire transporte de payload para a URL ou para analytics.
   *
   * `trimStart` e não `trim`: cortar o espaço final enquanto a pessoa digita
   * impede escrever "LOUD " antes de "GC".
   */
  public setSearchQuery(value: string): void {
    this._searchQuery.set(
      value
        .replace(INVISIBLE, '')
        .replace(WHITESPACE_RUN, ' ')
        .trimStart()
        .slice(0, SEARCH_MAX_LENGTH)
    );
  }

  /** Um `id` fora de `LEAGUES` é ignorado, e não vira filtro que não casa com nada. */
  public toggleLeague(id: string): void {
    if (!isLeagueId(id)) return;

    this._leagues.update((current) =>
      current.includes(id) ? current.filter((league) => league !== id) : [...current, id]
    );
  }

  /** Região fora da lista fechada é ignorada, mesma política das ligas. */
  public setRegion(region: string): void {
    if (!(REGION_FILTERS as readonly string[]).includes(region)) return;

    this._region.set(region as RegionFilter);
  }

  public setTransferFilter(filter: string): void {
    if (!isTransferFilter(filter)) return;

    this._transferFilter.set(filter);
  }

  public toggleSpoilerFree(): void {
    this._spoilerFree.update((on) => !on);
  }

  /**
   * Limpa **filtros**, e Sem Spoilers não é um.
   *
   * É uma preferência de privacidade: desligá-la aqui faria o botão "Limpar
   * filtros" revelar placares que a pessoa pediu para não ver — exatamente o
   * dano que o modo existe para evitar, disparado por um botão que promete
   * outra coisa.
   */
  public clearFilters(): void {
    this._searchQuery.set('');
    this._leagues.set([]);
    this._region.set('all');
    this._transferFilter.set('all');
  }

  public openPlayerProfile(player: IPlayerProfile): void {
    // Um perfil por vez: abrir jogador fecha o time, e vice-versa. Dois modais
    // empilhados deixariam o `Esc` ambíguo e o foco preso no de baixo.
    this._openTeam.set(null);
    this._openPlayer.set(player);
  }

  public closePlayerProfile(): void {
    this._openPlayer.set(null);
  }

  public openTeamProfile(team: ITeamProfile): void {
    this._openPlayer.set(null);
    this._openTeam.set(team);
  }

  public closeTeamProfile(): void {
    this._openTeam.set(null);
  }
}
