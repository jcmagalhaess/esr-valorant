import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router, Routes } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes as remoteRoutes } from './app.routes';
import { VALORANT_FETCH } from './core/data/valorant-assets.service';
import { LayoutComponent } from './core/layout/layout.component';
import { ShellStateService } from './core/state/shell-state.service';

/**
 * O remote **montado como o Host o monta**: sob um segmento.
 *
 * Esta é a diferença que os specs de componente não conseguem ver. Rodando
 * sozinho, o remote é a raiz: `routerLink="/event/x"` e
 * `[routerLink]="['event','x']" [relativeTo]="remoteRoot"` produzem exatamente
 * o mesmo `href`, `/event/x`. Um spec que afirma `href === '/event/x'` passa
 * com os dois — e o absoluto é justamente o bug que derruba o jogador para
 * fora do jogo dentro do Host.
 *
 * Aqui a tabela de rotas do remote entra como filha de `valorant`, que é o que
 * o `loadRemoteModule('esr-valorant', './Valorant')` faz do outro lado. Com um
 * ancestral acima, link relativo e link absoluto deixam de coincidir: o
 * relativo nasce `/valorant/...` e o absoluto, `/...`. É o teste que **sabe
 * reprovar**.
 */
describe('o remote montado sob um segmento, como o Host o monta', () => {
  /** O segmento que o Host prefixa. */
  const MOUNT = 'valorant';

  /** Uma rota fora do remote: para onde um link absoluto escaparia. */
  @Component({ standalone: true, template: 'fora do jogo' })
  class HostOutsideComponent {}

  const hostRoutes: Routes = [
    { path: 'home', component: HostOutsideComponent },
    // O Host também tem telas em `/event`, `/stats`, `/live`: é exatamente por
    // isso que um link absoluto daqui não dá erro — ele acerta outra tela.
    { path: 'event/:id', component: HostOutsideComponent },
    { path: MOUNT, children: remoteRoutes },
  ];

  let harness: RouterTestingHarness;
  let router: Router;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(hostRoutes),
        // O layout dispara a carga dos assets oficiais; o stub mantém a suíte
        // offline e determinística.
        { provide: VALORANT_FETCH, useValue: () => Promise.reject(new Error('offline')) },
      ],
    });

    router = TestBed.inject(Router);
    harness = await RouterTestingHarness.create();

    const shell = TestBed.inject(ShellStateService);

    shell.clearFilters();
    shell.closeProfiles();
  });

  /** Todos os `href` que a tela montada produziu. */
  function hrefs(): string[] {
    return Array.from(
      (harness.routeNativeElement?.ownerDocument.querySelectorAll<HTMLAnchorElement>(
        'val-layout a[href]'
      ) ?? [])
    ).map((anchor) => anchor.getAttribute('href') ?? '');
  }

  const telas: readonly { nome: string; url: string }[] = [
    { nome: 'Agenda', url: `/${ MOUNT }/schedule/all` },
    { nome: 'Live Play', url: `/${ MOUNT }/live` },
    { nome: 'Statistics', url: `/${ MOUNT }/stats` },
    { nome: 'Ranking', url: `/${ MOUNT }/ranking` },
    { nome: 'Eventos', url: `/${ MOUNT }/event` },
    { nome: 'Torneio', url: `/${ MOUNT }/event/valorant-champions-2024` },
    { nome: 'Match Center', url: `/${ MOUNT }/schedule/match/lev-g2-champions` },
    { nome: 'Compare', url: `/${ MOUNT }/compare` },
  ];

  for (const tela of telas) {
    it(`${ tela.nome }: todo link renderizado continua dentro do jogo`, async () => {
      await harness.navigateByUrl(tela.url);

      const links = hrefs();

      // Sem esta linha o `for` abaixo passaria numa tela sem link nenhum — e um
      // laço vazio é a forma mais comum de um teste deixar de conseguir falhar.
      expect(links.length).withContext(`${ tela.nome } não renderizou link algum`).toBeGreaterThan(0);

      for (const href of links) {
        expect(href)
          .withContext(`${ tela.nome }: ${ href } escapa do mount point`)
          .toMatch(new RegExp(`^/${ MOUNT }(/|$)`));
      }
    });
  }

  it('o card de Eventos aponta para o torneio **do remote**, e não para o do Host', async () => {
    // A versão anterior deste teste afirmava `/^\/event\/[a-z0-9-]+$/` com o
    // remote na raiz, onde relativo e absoluto dão a mesma string: ele passava
    // com `routerLink="/event/x"`, que é o bug. Com o mount point no caminho,
    // o absoluto cairia na rota `event/:id` do Host — a de `HostOutsideComponent`.
    await harness.navigateByUrl(`/${ MOUNT }/event`);

    const card = harness.routeNativeElement?.ownerDocument.querySelector<HTMLAnchorElement>(
      '.events__card'
    );

    expect(card).withContext('a grade de torneios não renderizou').toBeTruthy();
    expect(card!.getAttribute('href')).toMatch(
      new RegExp(`^/${ MOUNT }/event/[a-z0-9-]+$`)
    );
  });

  it('a sidebar continua dentro do jogo mesmo sem `[relativeTo]` no link', async () => {
    // `val-play-now` é o único link do remote sem `[relativeTo]` explícito. Ele
    // funciona porque o componente vive no template do `LayoutComponent` e
    // herda a `ActivatedRoute` da raiz do remote — mas isso é consequência de
    // **onde ele está montado**, não de uma decisão escrita. Mover o card para
    // dentro de uma tela quebraria o link sem erro nenhum; este teste é o que
    // acusa.
    await harness.navigateByUrl(`/${ MOUNT }/ranking`);

    const cta = harness.routeNativeElement?.ownerDocument.querySelector<HTMLAnchorElement>(
      '.play-now__cta'
    );

    expect(cta).toBeTruthy();
    expect(cta!.getAttribute('href')).toBe(`/${ MOUNT }/schedule/live-now`);
  });

  it('a raiz do remote redireciona para a agenda **dentro** do mount point', async () => {
    // Dois redirecionamentos encadeados: `'' → schedule` em `app.routes` e
    // `'' → all` em `schedule.routes`. Um `redirectTo: '/schedule'` em
    // qualquer um dos dois sairia do mount point — e é o tipo de barra que
    // passa em review porque "é só a rota padrão".
    await harness.navigateByUrl(`/${ MOUNT }`);

    expect(router.url).toBe(`/${ MOUNT }/schedule/all`);
  });

  it('o token da raiz do remote aponta para o mount point, e não para a raiz do Host', async () => {
    // `route.root` seria a raiz do **Router**, que federado é a do Host: navegar
    // a partir dela sai do jogo sem erro nenhum.
    await harness.navigateByUrl(`/${ MOUNT }/stats`);

    let route = TestBed.inject(ActivatedRoute);

    while (route.firstChild !== null) route = route.firstChild;

    const root = route.pathFromRoot.find(
      (candidate) => candidate.snapshot.routeConfig?.component === LayoutComponent
    );

    expect(root).withContext('raiz do remote não encontrada').toBeTruthy();
    expect(router.serializeUrl(router.createUrlTree(['schedule', 'match', 'x'], { relativeTo: root })))
      .toBe(`/${ MOUNT }/schedule/match/x`);
  });
});
