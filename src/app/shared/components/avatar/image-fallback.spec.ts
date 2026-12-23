import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes as remoteRoutes } from '../../../app.routes';
import { VALORANT_FETCH, ValorantAssetsService } from '../../../core/data/valorant-assets.service';
import { ShellStateService } from '../../../core/state/shell-state.service';

/**
 * Imagem que falha, **nas telas** — e não só no componente.
 *
 * `avatar.component.spec.ts` prova que o `val-avatar` sozinho cai nas
 * iniciais. O que ele não vê é o que isso faz com a linha ao redor: o retrato
 * de agente vem da CDN da Riot, que a CSP do Host pode recusar em silêncio, e
 * metade dos logos de time não tem arquivo. Numa tabela de sessenta linhas,
 * cada troca de `<img>` por `<span>` que mexa um pixel na altura empurra a
 * tabela inteira — e o caso comum não é uma imagem falhar, é **todas**.
 *
 * Por isso aqui se mede a caixa antes e depois, e não só a presença do
 * fallback.
 */
describe('imagem 404 nas telas da navegação principal', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(remoteRoutes),
        // Sem rede: o retrato de agente cai na tabela local de
        // `assets.config.ts`, que é o terceiro degrau do fallback.
        { provide: VALORANT_FETCH, useValue: () => Promise.reject(new Error('offline')) },
      ],
    });

    harness = await RouterTestingHarness.create();

    const shell = TestBed.inject(ShellStateService);

    shell.clearFilters();
    shell.closeProfiles();
  });

  function raiz(): HTMLElement {
    return harness.routeNativeElement as HTMLElement;
  }

  /** Dispara o `error` do `<img>` como o navegador faz num 404. */
  function quebrar(img: HTMLImageElement): void {
    img.dispatchEvent(new Event('error'));
    harness.detectChanges();
  }

  /** Arredonda para centésimo: `getBoundingClientRect` devolve fracionário. */
  function altura(element: Element): number {
    return Math.round(element.getBoundingClientRect().height * 100) / 100;
  }

  function largura(element: Element): number {
    return Math.round(element.getBoundingClientRect().width * 100) / 100;
  }

  it('Statistics: o logo do time vira iniciais sem mexer na altura da linha', async () => {
    await harness.navigateByUrl('/stats');

    const linha = raiz().querySelector<HTMLElement>('.stats__row')!;
    const slot = linha.querySelector<HTMLElement>('.stats__team val-avatar')!;
    const antes = { linha: altura(linha), slot: altura(slot), largura: largura(slot) };

    expect(slot.querySelector('img')).withContext('a célula não tinha imagem').toBeTruthy();

    quebrar(slot.querySelector('img')!);

    expect(slot.querySelector('img')).toBeNull();
    expect(slot.querySelector('.avatar__initials')?.textContent?.trim()).toBeTruthy();
    expect(altura(linha)).toBe(antes.linha);
    expect(altura(slot)).toBe(antes.slot);
    expect(largura(slot)).toBe(antes.largura);
  });

  it('Statistics: a tabela inteira sem imagem nenhuma mantém a altura', async () => {
    // O caso real da CSP não é um logo faltando, é o domínio recusado inteiro.
    await harness.navigateByUrl('/stats');

    const tabela = raiz().querySelector<HTMLElement>('.stats__table')!;
    const antes = altura(tabela);
    const imagens = Array.from(raiz().querySelectorAll<HTMLImageElement>('.stats__table img'));

    expect(imagens.length).toBeGreaterThan(10);

    for (const img of imagens) img.dispatchEvent(new Event('error'));
    harness.detectChanges();

    expect(raiz().querySelectorAll('.stats__table img').length).toBe(0);
    expect(raiz().querySelectorAll('.stats__table .avatar__initials').length)
      .toBe(imagens.length);
    expect(altura(tabela)).toBe(antes);
  });

  it('Ranking: o retrato do agente no chip de elenco vira iniciais do **nick**', async () => {
    // O `label` do chip é o nick, e não o nome do agente: caindo no fallback, o
    // que identifica a pessoa na tira continua sendo o nick. Com o rótulo
    // vazio o slot viraria um quadrado mudo.
    await harness.navigateByUrl('/ranking');

    const chip = raiz().querySelector<HTMLElement>('.ranking__chip')!;
    const nick = chip.querySelector('.ranking__chip-name')!.textContent!.trim();
    const slot = chip.querySelector<HTMLElement>('val-avatar')!;
    const antes = { chip: altura(chip), slot: largura(slot) };
    const img = slot.querySelector('img');

    expect(img).withContext('o chip não tinha retrato').toBeTruthy();

    quebrar(img!);

    expect(slot.getAttribute('aria-label')).toBe(nick);
    expect(slot.querySelector('.avatar__initials')?.textContent?.trim())
      .toBe(nick.replace(/[^\p{L}\p{N} ]/gu, '').trim().slice(0, 2).toUpperCase());
    expect(altura(chip)).toBe(antes.chip);
    expect(largura(slot)).toBe(antes.slot);
  });

  it('Eventos: o logo do torneio vira iniciais sem mexer na altura do card', async () => {
    await harness.navigateByUrl('/event');

    const card = raiz().querySelector<HTMLElement>('.events__card')!;
    const slot = card.querySelector<HTMLElement>('val-avatar')!;
    const antes = altura(card);
    const img = slot.querySelector('img');

    expect(img).withContext('o card não tinha logo').toBeTruthy();

    quebrar(img!);

    expect(slot.querySelector('.avatar__initials')).toBeTruthy();
    expect(altura(card)).toBe(antes);
  });

  it('nenhuma tela renderiza `<img src="">`, que o navegador pede de volta à página', async () => {
    // `src` vazio faz o Chrome e o Safari **rebuscarem o documento atual** e o
    // tratarem como imagem — uma requisição por slot, à origem do Host quando
    // federado. O `@if (!_failed() && src())` do `val-avatar` é o que fecha
    // isso, e é fácil de perder numa refatoração do template.
    for (const url of ['/stats', '/ranking', '/event', '/live', '/schedule/all']) {
      await harness.navigateByUrl(url);

      expect(raiz().querySelectorAll('img[src=""]').length).withContext(url).toBe(0);
      expect(raiz().querySelectorAll('img:not([src])').length).withContext(url).toBe(0);
    }
  });

  it('toda imagem das telas novas é `lazy` e tem texto alternativo', async () => {
    // Os retratos de agente pesam ~400KB cada; sessenta linhas de Statistics
    // sem `lazy` baixariam a lista inteira antes do primeiro scroll.
    for (const url of ['/stats', '/ranking', '/event']) {
      await harness.navigateByUrl(url);

      const imagens = Array.from(raiz().querySelectorAll<HTMLImageElement>('img'));

      expect(imagens.length).withContext(`${ url } sem imagem alguma`).toBeGreaterThan(0);

      for (const img of imagens) {
        expect(img.getAttribute('loading')).withContext(url).toBe('lazy');
        expect(img.getAttribute('alt')?.trim()).withContext(url).toBeTruthy();
      }
    }
  });

  it('agente desconhecido não vira URL: vai direto para as iniciais', async () => {
    // Sem rede e sem cache, `getAgentIcon` consulta a **tabela fechada** de
    // `assets.config.ts`. Nome que não está lá devolve string vazia — não há
    // caminho por onde um valor vindo do dado seja interpolado num endereço.
    await harness.navigateByUrl('/stats');

    const assets = TestBed.inject(ValorantAssetsService);

    expect(assets.getAgentIcon('Agente Que Não Existe')).toBe('');
    expect(assets.getAgentIcon('../../etc/passwd')).toBe('');
    expect(assets.getAgentIcon('constructor')).toBe('');
  });
});
