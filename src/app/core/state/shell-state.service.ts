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
import {
  PROFILE_STACK_LIMIT,
  ProfileRef,
  sameProfile,
} from '../../shared/models/profile.model';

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

  /**
   * Pilha de perfis, e não "um aberto por vez".
   *
   * Só o topo é renderizado — a razão original continua valendo: dois diálogos
   * empilhados na tela deixariam o `Esc` ambíguo e prenderiam o foco no de
   * baixo. O que a pilha acrescenta é o **caminho de volta**: abrir um jogador,
   * clicar no time dele e voltar devolve o jogador, em vez de fechar tudo e
   * obrigar a refazer a navegação.
   */
  private readonly _profiles = signal<readonly ProfileRef[]>([]);

  public readonly searchQuery = this._searchQuery.asReadonly();
  public readonly leagues = this._leagues.asReadonly();
  public readonly region = this._region.asReadonly();
  public readonly transferFilter = this._transferFilter.asReadonly();
  public readonly spoilerFree = this._spoilerFree.asReadonly();

  /** O perfil visível: o topo da pilha, ou `null` com a camada fechada. */
  public readonly openProfile = computed<ProfileRef | null>(() => {
    const stack = this._profiles();

    return stack[stack.length - 1] ?? null;
  });

  /** Há de onde voltar — o botão de voltar do modal só existe a partir do segundo. */
  public readonly canGoBack = computed(() => this._profiles().length > 1);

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

  public openPlayerProfile(id: string): void {
    this._push({ kind: 'player', id });
  }

  public openTeamProfile(id: string, splitId: string | null = null): void {
    this._push({ kind: 'team', id, splitId });
  }

  /** Volta um passo. No primeiro perfil, voltar é fechar. */
  public backProfile(): void {
    this._profiles.update((stack) => stack.slice(0, -1));
  }

  /**
   * Fecha a camada inteira, e não um passo.
   *
   * É o que `Esc` e o clique no backdrop fazem: quem aperta `Esc` quer sair do
   * modal, não navegar dentro dele. Voltar passo a passo é o botão de voltar.
   */
  public closeProfiles(): void {
    this._profiles.set([]);
  }

  private _push(ref: ProfileRef): void {
    this._profiles.update((stack) => {
      const top = stack[stack.length - 1];

      // Clicar no time que já está aberto não empilha o mesmo perfil duas
      // vezes — o botão de voltar levaria à mesma tela e pareceria quebrado.
      if (top !== undefined && sameProfile(top, ref)) return stack;

      const next = [...stack, ref];

      return next.length > PROFILE_STACK_LIMIT ? next.slice(-PROFILE_STACK_LIMIT) : next;
    });
  }
}
