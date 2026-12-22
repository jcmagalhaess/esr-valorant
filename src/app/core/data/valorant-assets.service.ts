import { computed, inject, Injectable, InjectionToken, signal } from '@angular/core';
import { agentAvatar } from '../../shared/configs/assets.config';
import {
  AgentSchema,
  CacheSchema,
  EnvelopeSchema,
  IAgentAsset,
  IMapAsset,
  ITierAsset,
  MapSchema,
  TierEpisodeSchema,
  TierSchema,
  ValorantAssetsCache,
} from './valorant-api.schema';

/**
 * Assets oficiais do Valorant, carregados em runtime da `valorant-api.com`.
 *
 * **API pública e sem chave.** Nenhum segredo entra no bundle porque não há
 * segredo: os três endpoints são abertos e só devolvem metadado de jogo. Se um
 * dia exigirem credencial, ela não pode vir para cá — bundle de frontend é
 * leitura pública, e federado ele é servido por outra origem ainda.
 *
 * Três camadas, nesta ordem:
 *
 * 1. **Cache** no `localStorage`, com 24h de validade. É o que a tela usa no
 *    primeiro quadro, antes de qualquer rede.
 * 2. **Rede**, com `AbortController` de 5s. O resultado substitui o cache.
 * 3. **Fallback local** — a tabela de agentes que já existia em
 *    `assets.config.ts`. Cobre o primeiro acesso sem rede, em que não há cache
 *    para servir.
 *
 * Nenhuma dessas camadas pode derrubar a tela: falha de rede, JSON torto,
 * `localStorage` bloqueado e resposta com campo faltando caem todos no que já
 * havia. O pior caso visível é o avatar virar iniciais, que é o fallback que o
 * `val-avatar` já desenha.
 */

const BASE = 'https://valorant-api.com/v1';

/** Português do Brasil: nome de agente e de mapa aparecem traduzidos na tela. */
const LANGUAGE = 'pt-BR';

/** 24h. Metadado de jogo muda a cada ato, não a cada reload. */
const TTL = 24 * 60 * 60 * 1000;

/** Acima disto a resposta não chega a tempo de servir ao primeiro quadro. */
const TIMEOUT = 5_000;

const CACHE_KEY = 'esr-valorant:assets:v1';

/**
 * O `fetch` entra por DI.
 *
 * É o que permite ao spec rodar offline e determinístico — e, no dia em que o
 * Host quiser passar o próprio cliente HTTP (com telemetria, por exemplo), o
 * ponto de troca já existe.
 */
export const VALORANT_FETCH = new InjectionToken<typeof fetch>('VALORANT_FETCH', {
  providedIn: 'root',
  factory: () => globalThis.fetch.bind(globalThis),
});

/** Chave de busca por nome: minúsculas, sem o que não for letra ou dígito. */
function key(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

@Injectable({ providedIn: 'root' })
export class ValorantAssetsService {
  private readonly _fetch = inject(VALORANT_FETCH);

  private readonly _agents = signal<readonly IAgentAsset[]>([]);
  private readonly _maps = signal<readonly IMapAsset[]>([]);
  private readonly _tiers = signal<readonly ITierAsset[]>([]);

  /** Verdadeiro quando a rede respondeu nesta sessão — o cache não conta. */
  private readonly _fresh = signal(false);

  private _loading = false;

  public readonly agents = this._agents.asReadonly();
  public readonly maps = this._maps.asReadonly();
  public readonly tiers = this._tiers.asReadonly();
  public readonly fresh = this._fresh.asReadonly();

  /** Índice por nome, recalculado só quando a lista muda. */
  private readonly _agentsByName = computed(
    () => new Map(this._agents().map((agent) => [key(agent.name), agent]))
  );

  private readonly _mapsByName = computed(
    () => new Map(this._maps().map((map) => [key(map.name), map]))
  );

  constructor() {
    // O cache entra **síncrono**, no construtor: a tela desenha o retrato certo
    // no primeiro quadro em vez de piscar iniciais até a rede responder.
    const cached = this._readCache();

    if (cached !== null) this._apply(cached);
  }

  /**
   * Garante que os assets estejam carregando. Idempotente.
   *
   * Chamado pela raiz do remote — e não de um `APP_INITIALIZER`, que federado
   * não existe: o Host importa `app.routes.ts`, e `app.config.ts` nunca roda.
   */
  public ensureLoaded(): Promise<void> {
    if (this._loading || this._fresh()) return Promise.resolve();

    const cached = this._readCache();

    // Cache fresco já serve: rede só quando ele vence ou não existe.
    if (cached !== null && Date.now() - cached.savedAt < TTL) return Promise.resolve();

    this._loading = true;

    // Devolve a promessa em vez de só disparar: quem chama na tela ignora
    // (`void`), e o spec consegue esperar o fim sem contar microtasks — o
    // encadeamento passa por `fetch`, `json()` e `allSettled`, e contar
    // `await`s na mão quebra ao acrescentar um passo.
    return this._refresh().finally(() => {
      this._loading = false;
    });
  }

  public getAgentByName(name: string): IAgentAsset | null {
    return this._agentsByName().get(key(name)) ?? null;
  }

  /**
   * URL do retrato do agente, ou string vazia.
   *
   * Vazio é resposta válida e esperada: o `val-avatar` cai nas iniciais, que é
   * o que acontece com agente novo antes de a API responder. Sem a API e sem
   * cache, a tabela local de `assets.config.ts` ainda resolve os conhecidos.
   */
  public getAgentIcon(name: string): string {
    return this.getAgentByName(name)?.icon ?? agentAvatar(name);
  }

  public getMapByName(name: string): IMapAsset | null {
    return this._mapsByName().get(key(name)) ?? null;
  }

  /** O splash do mapa — a arte larga, que serve de fundo. */
  public getMapImage(name: string): string {
    return this.getMapByName(name)?.splash ?? '';
  }

  /** O ícone de lista do mapa, quando existe; senão, o splash. */
  public getMapIcon(name: string): string {
    const map = this.getMapByName(name);

    return map?.icon ?? map?.splash ?? '';
  }

  public getCompetitiveTiers(): readonly ITierAsset[] {
    return this._tiers();
  }

  /**
   * Busca os três endpoints em paralelo e guarda o que validar.
   *
   * `allSettled` e não `all`: mapas fora do ar não podem derrubar os agentes.
   * Cada lista que falhar fica com o que já havia — cache ou fallback.
   */
  private async _refresh(): Promise<void> {
    const [agents, maps, tiers] = await Promise.allSettled([
      this._getAgents(),
      this._getMaps(),
      this._getTiers(),
    ]);

    const next: ValorantAssetsCache = {
      savedAt: Date.now(),
      agents: agents.status === 'fulfilled' && agents.value.length > 0
        ? agents.value
        : [...this._agents()],
      maps: maps.status === 'fulfilled' && maps.value.length > 0
        ? maps.value
        : [...this._maps()],
      tiers: tiers.status === 'fulfilled' && tiers.value.length > 0
        ? tiers.value
        : [...this._tiers()],
    };

    const anySucceeded = [agents, maps, tiers].some(
      (result) => result.status === 'fulfilled' && result.value.length > 0
    );

    // Tudo falhou: mantém o que estava na tela e **não** grava cache. Gravar
    // aqui carimbaria `savedAt` novo num conteúdo velho e adiaria a próxima
    // tentativa por 24h.
    if (!anySucceeded) return;

    this._apply(next);
    this._writeCache(next);
    this._fresh.set(true);
  }

  private _apply(data: ValorantAssetsCache): void {
    this._agents.set(data.agents);
    this._maps.set(data.maps);
    this._tiers.set(data.tiers);
  }

  private async _getAgents(): Promise<IAgentAsset[]> {
    const data = await this._getJson('/agents?isPlayableCharacter=true');

    return data.flatMap((entry) => {
      const parsed = AgentSchema.safeParse(entry);

      // Item inválido some da lista; a resposta inteira continua valendo. Um
      // agente novo com `displayIcon` nulo não pode apagar os outros.
      if (!parsed.success) return [];

      return [{
        uuid: parsed.data.uuid,
        name: parsed.data.displayName,
        icon: parsed.data.displayIcon,
        portrait: parsed.data.fullPortrait,
        role: parsed.data.role?.displayName ?? '',
      }];
    });
  }

  private async _getMaps(): Promise<IMapAsset[]> {
    const data = await this._getJson('/maps');

    return data.flatMap((entry) => {
      const parsed = MapSchema.safeParse(entry);

      if (!parsed.success) return [];

      return [{
        uuid: parsed.data.uuid,
        name: parsed.data.displayName,
        splash: parsed.data.splash,
        icon: parsed.data.listViewIcon ?? parsed.data.displayIcon,
      }];
    });
  }

  /**
   * Os tiers do **último** episódio.
   *
   * A API devolve a tabela de todos os episódios, e os antigos têm nomes que
   * saíram do jogo. O último é o que vale hoje; `Unranked` (tier 0) sai porque
   * não é uma faixa, é a ausência de uma.
   */
  private async _getTiers(): Promise<ITierAsset[]> {
    const data = await this._getJson('/competitivetiers');
    const episodes = data.flatMap((entry) => {
      const parsed = TierEpisodeSchema.safeParse(entry);

      return parsed.success ? [parsed.data] : [];
    });

    const latest = episodes[episodes.length - 1];

    if (latest === undefined) return [];

    return latest.tiers.flatMap((entry) => {
      const parsed = TierSchema.safeParse(entry);

      if (!parsed.success || parsed.data.tier === 0) return [];

      return [{
        tier: parsed.data.tier,
        name: parsed.data.tierName,
        division: parsed.data.divisionName,
        // `RRGGBBAA` sem `#` do lado da API; a tela quer CSS.
        color: `#${ parsed.data.color.slice(0, 6) }`,
        icon: parsed.data.smallIcon ?? parsed.data.largeIcon,
      }];
    });
  }

  /**
   * `GET` com timeout de 5s.
   *
   * `AbortController` porque `fetch` sem ele espera o que o sistema operacional
   * decidir — e uma aba aberta num Wi-Fi ruim ficaria pendurada sem nunca cair
   * no cache.
   */
  private async _getJson(path: string): Promise<unknown[]> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT);

    try {
      const separator = path.includes('?') ? '&' : '?';
      const response = await this._fetch(
        `${ BASE }${ path }${ separator }language=${ LANGUAGE }`,
        { signal: controller.signal, headers: { accept: 'application/json' } }
      );

      if (!response.ok) return [];

      const envelope = EnvelopeSchema.safeParse(await response.json());

      return envelope.success ? envelope.data.data : [];
    } catch {
      // Rede fora, timeout, CORS, JSON inválido: todos caem aqui e viram
      // "não veio nada", que o chamador já sabe tratar.
      return [];
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Lê o cache **validando**.
   *
   * Federado, o `localStorage` é o do Host e aceita escrita de qualquer script
   * da página. Sem revalidar, um cache forjado viraria `[src]` de imagem — e é
   * justamente a URL que o schema prende à CDN oficial.
   */
  private _readCache(): ValorantAssetsCache | null {
    try {
      const raw = globalThis.localStorage?.getItem(CACHE_KEY);

      if (!raw) return null;

      const parsed = CacheSchema.safeParse(JSON.parse(raw));

      return parsed.success ? parsed.data : null;
    } catch {
      // `localStorage` bloqueado por política de cookies ou JSON corrompido.
      return null;
    }
  }

  private _writeCache(data: ValorantAssetsCache): void {
    try {
      globalThis.localStorage?.setItem(CACHE_KEY, JSON.stringify(data));
    } catch {
      // Cota estourada ou armazenamento negado. A sessão continua com os
      // dados em memória; só a próxima visita volta a buscar na rede.
    }
  }
}
