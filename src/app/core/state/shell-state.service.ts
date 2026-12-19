import { computed, Injectable, signal } from '@angular/core';
import { isLeagueId } from '../../shared/models/league.model';
import { IRankedPlayer } from '../../shared/models/player.model';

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
  private readonly _openPlayer = signal<IRankedPlayer | null>(null);

  public readonly searchQuery = this._searchQuery.asReadonly();
  public readonly leagues = this._leagues.asReadonly();
  public readonly openPlayer = this._openPlayer.asReadonly();

  public readonly hasActiveFilters = computed(
    () => this._searchQuery().length > 0 || this._leagues().length > 0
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

  public clearFilters(): void {
    this._searchQuery.set('');
    this._leagues.set([]);
  }

  public openPlayerProfile(player: IRankedPlayer): void {
    this._openPlayer.set(player);
  }

  public closePlayerProfile(): void {
    this._openPlayer.set(null);
  }
}
