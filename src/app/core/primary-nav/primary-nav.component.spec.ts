import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes as appRoutes } from '../../app.routes';
import { MENU_MAIN } from '../../shared/configs/menu.config';
import { VALORANT_FETCH } from '../data/valorant-assets.service';

/**
 * A navegação principal, montada **dentro das rotas de verdade**.
 *
 * Rota é a classe de bug que só aparece acoplada ao Host, e a mais cara de
 * achar: um `/schedule` absoluto funciona rodando sozinho e navega para fora do
 * jogo dentro do Host. Por isso aqui se resolve a URL de verdade e se navega de
 * verdade, em vez de comparar o array de comandos com o que se espera dele.
 */
describe('PrimaryNavComponent — as abas do jogo', () => {
  let harness: RouterTestingHarness;
  let router: Router;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(appRoutes),
        // O layout dispara a carga dos assets oficiais; o stub mantém a suíte
        // offline e determinística.
        { provide: VALORANT_FETCH, useValue: () => Promise.reject(new Error('offline')) },
      ],
    });

    router = TestBed.inject(Router);
    harness = await RouterTestingHarness.create();
  });

  function tabs(): HTMLAnchorElement[] {
    return Array.from(harness.fixture.nativeElement.querySelectorAll('.primary-nav__tab'));
  }

  function ativa(): string | undefined {
    return tabs()
      .find((tab) => tab.classList.contains('primary-nav__tab--active'))
      ?.textContent?.trim();
  }

  it('renderiza as cinco abas, na ordem declarada', async () => {
    await harness.navigateByUrl('/schedule/all');

    expect(tabs().map((tab) => tab.textContent?.trim())).toEqual(
      MENU_MAIN.map((link) => link.label)
    );
  });

  it('nenhuma rota de aba começa em `/`, que escaparia do mount point', () => {
    for (const link of MENU_MAIN) {
      expect(link.route.startsWith('/')).withContext(link.label).toBeFalse();
    }
  });

  it('cada aba resolve para uma rota que existe de verdade', async () => {
    // Uma aba que não navega é pior que uma aba a menos: ela some do radar
    // porque o clique "não dá erro", só não faz nada.
    for (const link of MENU_MAIN) {
      await harness.navigateByUrl(`/${ link.route }`);

      // `startsWith` e não igualdade: `schedule` redireciona para a primeira
      // aba (`/schedule/all`), o que é o comportamento certo — e uma igualdade
      // aqui proibiria qualquer aba de ter uma tela padrão.
      expect(router.url).withContext(link.label).toMatch(new RegExp(`^/${ link.route }(/|$)`));
      expect(harness.fixture.nativeElement.querySelector('.shell__outlet')?.children.length)
        .withContext(`${ link.label } não montou nada no outlet`)
        .toBeGreaterThan(0);
    }
  });

  it('os links saem da raiz do remote, e não da raiz do Router', async () => {
    // Federado, a raiz do `Router` é a do **Host**: sair de lá navega para fora
    // do jogo. De `schedule/match/:id` o href ainda tem que apontar para a
    // irmã, e não para `schedule/match/stats`.
    await harness.navigateByUrl('/schedule/match/lev-g2-champions');

    expect(tabs().map((tab) => tab.getAttribute('href'))).toEqual(
      MENU_MAIN.map((link) => `/${ link.route }`)
    );
  });

  it('Schedule continua marcada dentro do Match Center', async () => {
    await harness.navigateByUrl('/schedule/match/lev-g2-champions');

    expect(ativa()).toBe('Schedule');
  });

  it('Eventos continua marcada dentro de um torneio', async () => {
    // É por isso que a lista e o detalhe dividem o segmento `event`: com
    // `events` para a lista, abrir um torneio apagaria a aba de onde a pessoa
    // veio.
    await harness.navigateByUrl('/event/valorant-champions-2024');

    expect(ativa()).toBe('Eventos');
  });

  it('só uma aba fica marcada por vez', async () => {
    for (const url of ['/live', '/stats', '/ranking', '/event']) {
      await harness.navigateByUrl(url);

      const marcadas = tabs().filter((tab) =>
        tab.classList.contains('primary-nav__tab--active')
      );

      expect(marcadas.length).withContext(url).toBe(1);
      expect(marcadas[0].getAttribute('aria-current')).toBe('page');
    }
  });
});
