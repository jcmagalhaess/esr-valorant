import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes as appRoutes } from '../../app.routes';
import { LayoutComponent } from '../../core/layout/layout.component';

/**
 * Para onde os links das telas de detalhe realmente apontam.
 *
 * Rota é a classe de bug que **só** aparece acoplada ao Host, e a mais cara de
 * achar: um `/schedule/...` absoluto funciona rodando sozinho e navega para
 * fora do jogo dentro do Host. Pior é o caso silencioso — `['..','..','x']`
 * não sobe dois níveis, produz um `..` **literal** na URL e o link morre sem
 * erro nenhum.
 *
 * Por isso aqui se resolve a URL de verdade, em vez de comparar o array de
 * comandos com o que se espera dele. Comando certo e URL errada foi
 * exatamente o que passou despercebido em quatro telas.
 */
describe('rotas relativas das telas de detalhe', () => {
  let router: Router;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(appRoutes)] });

    router = TestBed.inject(Router);
    harness = await RouterTestingHarness.create();
  });

  /** A rota da tela que está de fato na ponta. */
  function deepest(): ActivatedRoute {
    let route = TestBed.inject(ActivatedRoute);

    while (route.firstChild !== null) route = route.firstChild;

    return route;
  }

  /**
   * A raiz do remote: a rota do `LayoutComponent`, que é o que o token
   * `REMOTE_ROOT_ROUTE` entrega em runtime.
   *
   * Encontrada pelo componente, e não por índice fixo: federado, o Host
   * acrescenta ancestrais acima desta, e `pathFromRoot[1]` passaria a apontar
   * para uma rota que não é nossa.
   */
  function remoteRoot(): ActivatedRoute {
    const found = deepest().pathFromRoot.find(
      (route) => route.snapshot.routeConfig?.component === LayoutComponent
    );

    expect(found).withContext('raiz do remote não encontrada').toBeTruthy();

    return found!;
  }

  function resolve(commands: unknown[], relativeTo: ActivatedRoute): string {
    return router.serializeUrl(router.createUrlTree(commands, { relativeTo }));
  }

  describe('resolvendo contra a raiz do remote', () => {
    it('a agenda alcança o Match Center e o torneio', async () => {
      await harness.navigateByUrl('/schedule/results');

      const root = remoteRoot();

      expect(resolve(['schedule', 'match', 'lev-g2-champions'], root))
        .toBe('/schedule/match/lev-g2-champions');
      expect(resolve(['event', 'valorant-champions-2024'], root))
        .toBe('/event/valorant-champions-2024');
    });

    it('o Match Center alcança outra partida e volta para a agenda', async () => {
      await harness.navigateByUrl('/schedule/match/lev-g2-champions');

      const root = remoteRoot();

      expect(resolve(['schedule', 'match', 'lev-sen-champions'], root))
        .toBe('/schedule/match/lev-sen-champions');
      expect(resolve(['schedule'], root)).toBe('/schedule');
    });

    it('o torneio alcança o Match Center e a agenda', async () => {
      await harness.navigateByUrl('/event/valorant-champions-2024');

      const root = remoteRoot();

      expect(resolve(['schedule', 'match', 'lev-g2-champions'], root))
        .toBe('/schedule/match/lev-g2-champions');
      expect(resolve(['compare'], root)).toBe('/compare');
    });
  });

  describe('a armadilha que o token existe para evitar', () => {
    it('dois `..` não sobem dois níveis — viram `..` literal na URL', async () => {
      // Guarda de regressão. Se alguém "simplificar" os links de volta para
      // `['..','..','x']` por parecer mais idiomático, este teste explica por
      // que não dá: o resultado não é um erro, é uma URL que não casa com rota
      // nenhuma e um link que não leva a lugar algum.
      await harness.navigateByUrl('/schedule/results');

      expect(resolve(['..', '..', 'event', 'x'], deepest()))
        .toBe('/schedule/../event/x');
    });

    it('um `..` sobe um segmento só, e para no teto da rota', async () => {
      await harness.navigateByUrl('/schedule/match/lev-g2-champions');

      // Era o `routerLink=".."` de "Voltar para a agenda": `/schedule/match`
      // não é rota, e o botão não fazia nada.
      expect(resolve(['..'], deepest())).toBe('/schedule/match');
    });
  });

  it('nenhuma rota do remote começa em `/`, que escaparia do mount point', () => {
    const paths: string[] = [];

    const walk = (list: typeof appRoutes): void => {
      for (const route of list) {
        if (route.path !== undefined) paths.push(route.path);
        if (route.children) walk(route.children);
      }
    };

    walk(appRoutes);

    expect(paths.length).toBeGreaterThan(0);

    for (const path of paths) {
      expect(path.startsWith('/')).withContext(path).toBeFalse();
    }
  });
});
