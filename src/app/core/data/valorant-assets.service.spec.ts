import { TestBed } from '@angular/core/testing';
import { DEFAULT_LOCALE, LOCALE_STORAGE_KEY } from '../i18n/locale';
import { isOfficialMedia, MEDIA_ORIGIN } from './valorant-api.schema';
import { ValorantAssetsService, VALORANT_FETCH } from './valorant-assets.service';

/**
 * A chave de cache carrega o **idioma** desde que nome de agente passou a vir
 * traduzido da API. Semear a chave sem sufixo não falha com erro: o serviço
 * simplesmente não acha o cache, e o teste passa a medir outra coisa.
 */
const CACHE_KEY = 'esr-valorant:assets:v1:pt-BR';
const DAY = 24 * 60 * 60 * 1000;

const JETT = {
  uuid: 'add6443a-41bd-e414-f6ad-e58d267f4e95',
  displayName: 'Jett',
  displayIcon: `${ MEDIA_ORIGIN }/agents/jett/displayicon.png`,
  fullPortrait: null,
  role: { displayName: 'Duelista' },
};

const ASCENT = {
  uuid: '7eaecc1b-4337-bbf6-6ab9-04b8f06b3319',
  displayName: 'Ascent',
  splash: `${ MEDIA_ORIGIN }/maps/ascent/splash.png`,
  listViewIcon: `${ MEDIA_ORIGIN }/maps/ascent/listviewicon.png`,
  displayIcon: null,
};

const TIERS = {
  uuid: 'episode-1',
  tiers: [
    { tier: 0, tierName: 'Unranked', divisionName: 'Unranked', color: 'ffffffff', smallIcon: null, largeIcon: null },
    {
      tier: 3,
      tierName: 'Ferro 1',
      divisionName: 'Ferro',
      color: '4d4d4dff',
      smallIcon: `${ MEDIA_ORIGIN }/competitivetiers/3/smallicon.png`,
      largeIcon: null,
    },
  ],
};

/** Responde cada endpoint pelo caminho, contando quantas chamadas houve. */
const apiStub = (overrides: Record<string, unknown[]> = {}) => {
  const calls: string[] = [];

  const stub = (input: RequestInfo | URL): Promise<Response> => {
    const url = `${ input }`;

    calls.push(url);

    const data = url.includes('/agents')
      ? overrides['agents'] ?? [JETT]
      : url.includes('/maps')
        ? overrides['maps'] ?? [ASCENT]
        : overrides['tiers'] ?? [TIERS];

    return Promise.resolve(
      new Response(JSON.stringify({ status: 200, data }), { status: 200 })
    );
  };

  return { stub: stub as unknown as typeof fetch, calls };
};

const build = (fetchStub: typeof fetch) => {
  TestBed.configureTestingModule({
    providers: [{ provide: VALORANT_FETCH, useValue: fetchStub }],
  });

  return TestBed.inject(ValorantAssetsService);
};

describe('ValorantAssetsService', () => {
  // `clear()`, e não `removeItem(CACHE_KEY)`: agora há **uma chave por
  // idioma**, e apagar só a do idioma corrente deixaria a dos outros dois
  // atravessar para o teste seguinte — foi assim que um teste que esperava
  // lista vazia passou a ver trinta agentes gravados pelo vizinho.
  //
  // O idioma é semeado em vez de herdado: sem isso o resultado depende de
  // `navigator.languages`, que muda com o navegador que roda a suíte.
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(LOCALE_STORAGE_KEY, DEFAULT_LOCALE);
  });

  afterEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  describe('URL de imagem', () => {
    it('aceita só a CDN oficial', () => {
      expect(isOfficialMedia(`${ MEDIA_ORIGIN }/agents/x.png`)).toBeTrue();
    });

    it('recusa host parecido, credencial embutida e esquema de dados', () => {
      // `startsWith` aceitaria o segundo: o navegador resolve
      // `media.valorant-api.com@evil.com` para `evil.com`.
      for (const hostil of [
        'https://media.valorant-api.com.evil.com/x.png',
        'https://media.valorant-api.com@evil.com/x.png',
        'http://media.valorant-api.com/x.png',
        'data:image/png;base64,AAA',
        'javascript:alert(1)',
        'nao-e-url',
      ]) {
        expect(isOfficialMedia(hostil)).withContext(hostil).toBeFalse();
      }
    });
  });

  describe('carga pela rede', () => {
    it('indexa agentes e mapas por nome, em qualquer caixa', async () => {
      const { stub } = apiStub();
      const service = build(stub);

      await service.ensureLoaded();

      expect(service.getAgentByName('jett')?.name).toBe('Jett');
      expect(service.getAgentIcon('JETT')).toBe(JETT.displayIcon);
      expect(service.getMapImage('ascent')).toBe(ASCENT.splash);
    });

    it('manda a chave de idioma e nenhuma credencial', async () => {
      // A API é pública: qualquer chave aqui estaria no bundle, que é leitura
      // pública — e federado é servido por outra origem ainda.
      const { stub, calls } = apiStub();
      const service = build(stub);

      await service.ensureLoaded();

      expect(calls.length).toBe(3);
      for (const url of calls) {
        // `API_LANGUAGES` é tabela própria, e não a tag do `Intl`: para `en`
        // os dois divergem (`en-US` aqui, `en-GB` no `Intl`).
        expect(url).toContain('language=pt-BR');
        expect(url.toLowerCase()).not.toContain('key=');
        expect(url.toLowerCase()).not.toContain('token');
      }
    });

    it('descarta o item inválido, e não a resposta inteira', async () => {
      // Um agente novo com `displayIcon` nulo não pode apagar os outros.
      const { stub } = apiStub({
        agents: [{ ...JETT, displayIcon: null }, { ...JETT, uuid: 'x', displayName: 'Raze' }],
      });
      const service = build(stub);

      await service.ensureLoaded();

      expect(service.agents().map((agent) => agent.name)).toEqual(['Raze']);
    });

    it('fica só com os tiers do último episódio, sem o Unranked', async () => {
      const { stub } = apiStub();
      const service = build(stub);

      await service.ensureLoaded();

      const tiers = service.getCompetitiveTiers();

      expect(tiers.length).toBe(1);
      expect(tiers[0]).toEqual(jasmine.objectContaining({ tier: 3, name: 'Ferro 1', color: '#4d4d4d' }));
    });
  });

  describe('cache com TTL de 24h', () => {
    const writeCache = (savedAt: number) => localStorage.setItem(CACHE_KEY, JSON.stringify({
      savedAt,
      agents: [{ uuid: 'u', name: 'Sova', icon: JETT.displayIcon, portrait: null, role: 'Iniciador' }],
      maps: [],
      tiers: [],
    }));

    it('serve o cache no primeiro quadro, sem esperar a rede', () => {
      writeCache(Date.now());

      const { stub, calls } = apiStub();
      const service = build(stub);

      // Sem `ensureLoaded`, sem rede — e o dado já está na tela.
      expect(service.getAgentByName('sova')?.name).toBe('Sova');
      expect(calls.length).toBe(0);
    });

    it('não vai à rede enquanto o cache está fresco', () => {
      writeCache(Date.now() - 1000);

      const { stub, calls } = apiStub();
      const service = build(stub);

      service.ensureLoaded();

      expect(calls.length).toBe(0);
    });

    it('vai à rede quando o cache vence', async () => {
      writeCache(Date.now() - DAY - 1000);

      const { stub, calls } = apiStub();
      const service = build(stub);

      await service.ensureLoaded();

      expect(calls.length).toBe(3);
    });

    it('recusa cache forjado com imagem fora da CDN', () => {
      // Federado o `localStorage` é o do Host: qualquer script da página
      // escreve nele, e sem revalidar isso viraria `[src]`.
      localStorage.setItem(CACHE_KEY, JSON.stringify({
        savedAt: Date.now(),
        agents: [{ uuid: 'u', name: 'Jett', icon: 'https://evil.com/x.png', portrait: null, role: '' }],
        maps: [],
        tiers: [],
      }));

      const { stub } = apiStub();
      const service = build(stub);

      expect(service.agents()).toEqual([]);
    });

    it('sobrevive a cache corrompido', () => {
      localStorage.setItem(CACHE_KEY, '{nao e json');

      const { stub } = apiStub();

      expect(() => build(stub).agents()).not.toThrow();
    });
  });

  describe('falha de rede', () => {
    it('mantém o cache anterior quando a API cai', async () => {
      localStorage.setItem(CACHE_KEY, JSON.stringify({
        savedAt: Date.now() - DAY - 1000,
        agents: [{ uuid: 'u', name: 'Sova', icon: JETT.displayIcon, portrait: null, role: '' }],
        maps: [],
        tiers: [],
      }));

      const service = build((() => Promise.reject(new Error('offline'))) as unknown as typeof fetch);

      await service.ensureLoaded();

      expect(service.getAgentByName('sova')?.name).toBe('Sova');
      // E não carimba `savedAt` novo num conteúdo velho: isso adiaria a
      // próxima tentativa por 24h.
      expect(service.fresh()).toBeFalse();
    });

    it('cai na tabela local quando não há cache nem rede', async () => {
      const service = build((() => Promise.reject(new Error('offline'))) as unknown as typeof fetch);

      await service.ensureLoaded();

      // `agentAvatar` de `assets.config` ainda resolve os agentes conhecidos.
      expect(service.getAgentIcon('jett')).toContain(MEDIA_ORIGIN);
      // E agente desconhecido devolve vazio, que vira iniciais na tela.
      expect(service.getAgentIcon('agente-que-nao-existe')).toBe('');
    });

    it('não quebra com HTTP 500 nem com JSON fora do formato', async () => {
      const service = build((() =>
        Promise.resolve(new Response('não é json', { status: 500 }))) as unknown as typeof fetch);

      await service.ensureLoaded();

      expect(service.agents()).toEqual([]);
      expect(service.fresh()).toBeFalse();
    });
  });
});
