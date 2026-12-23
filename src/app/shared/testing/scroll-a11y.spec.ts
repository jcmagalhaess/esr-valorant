import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes as remoteRoutes } from '../../app.routes';
import { VALORANT_FETCH } from '../../core/data/valorant-assets.service';
import { ShellStateService } from '../../core/state/shell-state.service';

/**
 * Fileira que rola precisa ser alcançável **sem mouse**.
 *
 * O PR de responsividade trocou "quebrar em duas linhas" por "rolar na
 * horizontal" em chips de região, filtros de estado, abas de modal e tira de
 * elenco — e escondeu a barra de rolagem junto (`no-scrollbar`). As duas
 * decisões estão certas no toque e no mouse; juntas, elas criam uma pergunta
 * que nenhum teste de transbordo responde: **o que saiu da vista ainda dá para
 * alcançar pelo teclado?**
 *
 * Há dois jeitos de responder sim, e só esses dois:
 *
 * 1. O contêiner tem `tabindex="0"` — é o que as tabelas fazem. Aí o `Tab`
 *    pousa nele e as setas rolam.
 * 2. O contêiner tem um controle focável dentro de cada "página" de conteúdo.
 *    Aí o `Tab` percorre os controles e o navegador rola até cada um
 *    (`scrollIntoView` implícito do foco).
 *
 * Um contêiner que rola, esconde a barra e não tem nenhum dos dois é conteúdo
 * inalcançável para quem não usa mouse — e, como a barra está escondida, nem
 * sinal de que ele existe. Esta suíte é o guarda disso.
 *
 * **O que ela não cobre**, e precisa estar dito: o `@media` continua avaliado
 * contra a janela do Karma. O que se mede aqui é a *estrutura* — quem rola e
 * quem é focável —, que não depende da largura. Se a rolagem de verdade
 * acontece em 375px é outra pergunta, e `viewport.ts` explica por que ela não
 * cabe neste runner.
 */
describe('acessibilidade de teclado nas fileiras que rolam', () => {
  const FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]),' +
    ' textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(remoteRoutes),
        { provide: VALORANT_FETCH, useValue: () => Promise.reject(new Error('offline')) },
      ],
    });

    harness = await RouterTestingHarness.create();

    const shell = TestBed.inject(ShellStateService);

    shell.clearFilters();
    shell.closeProfiles();
  });

  /** Todo elemento que **de fato** rola na horizontal, pelo estilo computado. */
  function scrollers(root: Element): HTMLElement[] {
    return Array.from(root.querySelectorAll<HTMLElement>('*')).filter((element) => {
      const overflow = getComputedStyle(element).overflowX;

      return overflow === 'auto' || overflow === 'scroll';
    });
  }

  function alcancavel(element: HTMLElement): boolean {
    const tabindex = element.getAttribute('tabindex');

    if (tabindex !== null && Number(tabindex) >= 0) return true;

    return element.querySelector(FOCUSABLE) !== null;
  }

  /** Um nome útil no erro: o `class` é o que identifica a fileira no SCSS. */
  function nomear(element: HTMLElement): string {
    return `${ element.tagName.toLowerCase() }.${ element.className || '(sem classe)' }`;
  }

  async function auditar(url: string, contexto: string): Promise<void> {
    await harness.navigateByUrl(url);

    const raiz = harness.routeNativeElement!;
    const fileiras = scrollers(raiz);

    // Sem esta linha, uma tela que deixasse de ter fileira rolante passaria no
    // laço vazio — e o teste continuaria verde dizendo o contrário do que
    // deveria.
    expect(fileiras.length)
      .withContext(`${ contexto }: nenhuma fileira rolante encontrada — o seletor parou de casar?`)
      .toBeGreaterThan(0);

    for (const fileira of fileiras) {
      expect(alcancavel(fileira))
        .withContext(`${ contexto }: ${ nomear(fileira) } rola e não é alcançável por teclado`)
        .toBeTrue();
    }
  }

  it('Eventos: os chips de estado e a grade', async () => {
    await auditar('/event', 'Eventos');
  });

  it('Live Play: os chips de região da barra de ferramentas', async () => {
    await auditar('/live', 'Live Play');
  });

  it('Statistics: a tabela de oito colunas e os chips de região', async () => {
    await auditar('/stats', 'Statistics');
  });

  it('Ranking: a tira de elenco de cada linha', async () => {
    await auditar('/ranking', 'Ranking');
  });

  it('Match Center: o scoreboard, que era o único transbordando para a página', async () => {
    await auditar('/schedule/match/lev-g2-champions', 'Match Center');
  });

  it('Torneio: chaveamento, quadro de posições e líderes', async () => {
    await auditar('/event/valorant-champions-2024', 'Torneio');
  });

  it('Perfil do jogador: a camada aberta sobre a tela', async () => {
    await harness.navigateByUrl('/stats');

    TestBed.inject(ShellStateService).openPlayerProfile('aspas');
    harness.detectChanges();
    await harness.fixture.whenStable();
    harness.detectChanges();

    const modal = harness.routeNativeElement!.querySelector<HTMLElement>('[role="dialog"]')!;

    expect(modal).toBeTruthy();

    const fileiras = scrollers(modal);

    expect(fileiras.length).toBeGreaterThan(0);

    for (const fileira of fileiras) {
      // `shelf__list` está fora **com nome e motivo**, e não por um filtro
      // genérico: ver o teste seguinte, que é onde a dívida mora.
      if (fileira.classList.contains('shelf__list')) continue;

      expect(alcancavel(fileira))
        .withContext(`Perfil do jogador: ${ nomear(fileira) } rola e não é alcançável por teclado`)
        .toBeTrue();
    }
  });

  it('DÍVIDA: a prateleira de troféus rola e não é alcançável por teclado', async () => {
    // Achado desta rodada, **não corrigido aqui**: `val-trophy-shelf` desenha
    // `<li>` sem controle focável dentro de um `<ul>` com `overflow-x: auto`.
    // Com mouse dá para arrastar — a barra dela é `thin`, e não `none`, então
    // ao menos há pista visual. Sem mouse, um currículo de dez títulos tem os
    // últimos inalcançáveis: nem `Tab` pousa no `<ul>`, nem há botão para o
    // foco percorrer. É a única fileira rolante do remote nessa situação.
    //
    // A correção é uma linha no template do componente (`tabindex="0"`,
    // `role="group"` e `aria-label`, como as tabelas já fazem), e por isso é
    // do dono da camada, não deste PR.
    //
    // **Este teste é escrito para quebrar quando a correção entrar.** Aí é só
    // apagá-lo e tirar a exceção do laço acima.
    await harness.navigateByUrl('/stats');

    TestBed.inject(ShellStateService).openPlayerProfile('aspas');
    harness.detectChanges();
    await harness.fixture.whenStable();
    harness.detectChanges();

    const shelf = harness.routeNativeElement!.querySelector<HTMLElement>('.shelf__list');

    expect(shelf).withContext('o perfil de `aspas` precisa ter troféus').toBeTruthy();
    expect(getComputedStyle(shelf!).overflowX).toBe('auto');
    expect(alcancavel(shelf!))
      .withContext('a prateleira ficou alcançável: apague este teste e a exceção do laço acima')
      .toBeFalse();
  });

  it('a tira de elenco do Ranking é alcançável chip a chip, e não só o primeiro', async () => {
    // O caso que o laço acima não distingue: uma fileira com **um** controle
    // focável passa na regra 2 e continua tendo conteúdo inalcançável depois
    // dele. No elenco são cinco botões, um por jogador, e é isso que faz o
    // `Tab` percorrer a fileira inteira rolando junto.
    await harness.navigateByUrl('/ranking');

    const tira = harness.routeNativeElement!.querySelector<HTMLElement>('.ranking__roster')!;
    const focaveis = tira.querySelectorAll(FOCUSABLE);

    expect(focaveis.length).toBe(5);
  });

  it('as abas do modal rolam com `tabindex` rotativo — as setas é que andam', async () => {
    // A fileira de abas é o caso em que a regra 2 quase falha: pelo padrão de
    // `tablist`, só a aba **ativa** é alcançável por `Tab`. O que percorre a
    // fileira é a seta, e é a seta que move o foco (e com ele a rolagem). Sem
    // isso, as abas da direita ficariam atrás de uma barra que não existe.
    await harness.navigateByUrl('/stats');

    TestBed.inject(ShellStateService).openPlayerProfile('aspas');
    harness.detectChanges();
    await harness.fixture.whenStable();
    harness.detectChanges();

    const abas = Array.from(
      harness.routeNativeElement!.querySelectorAll<HTMLButtonElement>('[role="tab"]')
    );

    expect(abas.length).toBeGreaterThan(1);
    expect(abas.filter((aba) => aba.getAttribute('tabindex') === '0').length)
      .withContext('`tablist` tem exatamente uma aba alcançável por Tab')
      .toBe(1);

    // A seta leva o foco **e** a seleção para a seguinte: é o que impede o
    // teclado de ficar preso num botão que acabou de virar `tabindex="-1"`.
    abas[0].focus();
    abas[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    harness.detectChanges();

    expect(document.activeElement).toBe(abas[1]);
    expect(abas[1].getAttribute('aria-selected')).toBe('true');
  });
});
