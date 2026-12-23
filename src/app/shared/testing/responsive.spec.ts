import { Component, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { VALORANT_FETCH } from '../../core/data/valorant-assets.service';
import { LayoutComponent } from '../../core/layout/layout.component';
import { ShellStateService } from '../../core/state/shell-state.service';
import { EventsComponent } from '../../features/events/containers/events/events.component';
import { LivePlayComponent } from '../../features/live/containers/live-play/live-play.component';
import { RankingComponent } from '../../features/ranking/containers/ranking/ranking.component';
import { StatisticsComponent } from '../../features/statistics/containers/statistics/statistics.component';
import { MatchCardComponent } from '../../features/schedule/components/match-card/match-card.component';
import { MATCHES } from '../../features/schedule/data/schedule.fixture';
import { MIN_TOUCH_TARGET, overflowAt, touchSize, VIEWPORTS } from './viewport';

/**
 * Responsividade: nenhuma tela pode transbordar na horizontal.
 *
 * Transbordo horizontal é o defeito que estraga a página inteira e não só o
 * componente culpado — uma tabela 40px larga demais dá barra no `<body>`, e
 * todo o resto passa a rolar junto. Federado é pior: a barra aparece no
 * documento do **Host**, e o jogo leva a casca junto.
 *
 * Ver `viewport.ts` para o que esta medição cobre e o que ela **não** cobre:
 * as regras de `@media` continuam avaliadas contra a janela do Karma, então
 * aqui se mede o layout desktop espremido na largura alvo — um caso mais
 * severo que o real, e por isso útil como piso.
 */
describe('responsividade — sem transbordo horizontal', () => {
  describe('a própria medição', () => {
    // Guarda do guarda. Um teste de transbordo que nunca acusa transbordo
    // passa com o layout quebrado e dá a impressão oposta — foi exatamente o
    // que aconteceu com uma asserção de rota neste repositório. Aqui se prova
    // que `overflowAt` sabe reprovar antes de confiar no verde dele.
    it('acusa um elemento mais largo que a largura dada', () => {
      const largo = document.createElement('div');

      largo.style.width = '900px';
      largo.style.flex = '0 0 auto';

      expect(overflowAt(largo, 375)).toBeGreaterThan(0);
    });

    it('não acusa um elemento que cabe', () => {
      const estreito = document.createElement('div');

      estreito.style.width = '100px';

      expect(overflowAt(estreito, 375)).toBe(0);
    });

    it('devolve o elemento para o lugar de onde saiu', () => {
      // Senão o nó fica órfão no `body` e vaza para o teste seguinte.
      const pai = document.createElement('div');
      const filho = document.createElement('span');
      const irmao = document.createElement('b');

      pai.append(filho, irmao);
      overflowAt(filho, 375);

      expect(filho.parentElement).toBe(pai);
      expect(filho.nextSibling).toBe(irmao);
    });
  });

  /** Monta um componente e devolve o elemento raiz dele. */
  function mount<T>(component: Type<T>): HTMLElement {
    const fixture = TestBed.createComponent(component);

    fixture.detectChanges();

    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        // As telas que montam o layout disparam a carga de assets; o stub
        // mantém a suíte offline e determinística.
        { provide: VALORANT_FETCH, useValue: () => Promise.reject(new Error('offline')) },
      ],
    });

    const shell = TestBed.inject(ShellStateService);

    shell.clearFilters();
    shell.closeProfiles();
  });

  const telas: readonly { nome: string; componente: Type<unknown> }[] = [
    { nome: 'Eventos', componente: EventsComponent },
    { nome: 'Live Play', componente: LivePlayComponent },
    { nome: 'Statistics', componente: StatisticsComponent },
    { nome: 'Ranking', componente: RankingComponent },
  ];

  for (const [rotulo, largura] of Object.entries(VIEWPORTS)) {
    describe(`${ rotulo } (${ largura }px)`, () => {
      for (const tela of telas) {
        it(`${ tela.nome } cabe na largura`, () => {
          const el = mount(tela.componente);

          expect(overflowAt(el, largura))
            .withContext(`${ tela.nome } transborda em ${ largura }px`)
            .toBe(0);
        });
      }

      it('a casca com sidebar e barra de filtros cabe na largura', () => {
        const el = mount(LayoutComponent);

        expect(overflowAt(el, largura)).toBe(0);
      });

      it('o card de partida expandido cabe na largura', () => {
        // O card aberto é o objeto mais largo da agenda: duas composições de
        // cinco retratos e três destaques.
        const fixture = TestBed.createComponent(MatchCardComponent);

        fixture.componentRef.setInput('match', MATCHES.find((m) => m.status === 'finished')!);
        fixture.componentRef.setInput('expanded', true);
        fixture.detectChanges();

        expect(overflowAt(fixture.nativeElement as HTMLElement, largura)).toBe(0);
      });
    });
  }

  it('as tabelas rolam por um contêiner próprio, e não pela página', () => {
    // A tabela **pode** ser mais larga que a tela — ela tem `min-width` de
    // propósito. O que não pode é esse excesso vazar: quem rola é o contêiner.
    const el = mount(StatisticsComponent);
    const scroll = el.querySelector<HTMLElement>('.stats__scroll');

    expect(scroll).withContext('tabela sem contêiner de rolagem').toBeTruthy();
    expect(getComputedStyle(scroll!).overflowX).toBe('auto');
    // E o contêiner é alcançável por teclado: sem isto, quem não usa mouse não
    // chega nas colunas da direita.
    expect(scroll!.getAttribute('tabindex')).toBe('0');
    expect(scroll!.getAttribute('aria-label')).toBeTruthy();
  });
});

/**
 * Alvo de toque.
 *
 * Os controles compactos do DS — chips de região, filtros de estado, chips de
 * elenco — têm 26px de altura por decisão visual. O alvo é estendido por um
 * `::after`, então a medida precisa olhar o pseudo-elemento; ver `touchSize`.
 */
describe('responsividade — área de toque', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: VALORANT_FETCH, useValue: () => Promise.reject(new Error('offline')) },
      ],
    });

    const shell = TestBed.inject(ShellStateService);

    shell.clearFilters();
    shell.closeProfiles();
  });

  @Component({
    standalone: true,
    imports: [EventsComponent],
    template: '<app-events />',
  })
  class HostEventos {}

  it('os chips de estado da aba Eventos têm alvo confortável', () => {
    const fixture = TestBed.createComponent(HostEventos);

    fixture.detectChanges();

    const chips = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('.events__filter')
    );

    expect(chips.length).toBeGreaterThan(0);

    for (const chip of chips) {
      const { width, height } = touchSize(chip);

      expect(height)
        .withContext(`chip "${ chip.textContent?.trim() }" baixo demais`)
        .toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
      expect(width)
        .withContext(`chip "${ chip.textContent?.trim() }" estreito demais`)
        .toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
    }
  });

  /** Mede uma fileira inteira de controles de uma vez. */
  function medirTodos(raiz: HTMLElement, selector: string, minimo: number): void {
    const controles = Array.from(raiz.querySelectorAll(selector));

    expect(controles.length).withContext(`nada casou com ${ selector }`).toBeGreaterThan(0);

    for (const controle of controles) {
      const { width, height } = touchSize(controle);
      const nome = `${ selector } "${ controle.textContent?.trim() || controle.getAttribute('aria-label') }"`;

      expect(height).withContext(`${ nome } baixo demais`).toBeGreaterThanOrEqual(minimo);
      expect(width).withContext(`${ nome } estreito demais`).toBeGreaterThanOrEqual(minimo);
    }
  }

  it('os chips de região têm alvo confortável — as quatro telas usam esta fileira', () => {
    // O `::after` do mixin é o que estende o alvo sem engordar a pílula de
    // 26px. A medida precisa do pseudo-elemento: `getBoundingClientRect`
    // sozinho reprovaria todos eles sem que haja problema de toque.
    const fixture = TestBed.createComponent(StatisticsComponent);

    fixture.detectChanges();

    medirTodos(fixture.nativeElement as HTMLElement, '.regions__chip', MIN_TOUCH_TARGET);
  });

  it('os chips de elenco do Ranking têm alvo confortável', () => {
    const fixture = TestBed.createComponent(RankingComponent);

    fixture.detectChanges();

    medirTodos(fixture.nativeElement as HTMLElement, '.ranking__chip', MIN_TOUCH_TARGET);
  });

  it('fechar e voltar do modal são os controles mais caros de errar', () => {
    // Errar o "fechar" num celular deixa a pessoa presa na camada: é o único
    // controle cuja falha não tem segunda tentativa óbvia.
    const shell = TestBed.inject(ShellStateService);

    shell.openPlayerProfile('aspas');
    shell.openTeamProfile('leviatan');

    const fixture = TestBed.createComponent(LayoutComponent);

    fixture.detectChanges();

    const raiz = fixture.nativeElement as HTMLElement;

    // Os dois: com a pilha em dois perfis, o de voltar também está na tela.
    expect(raiz.querySelectorAll('.modal__btn').length).toBe(2);
    medirTodos(raiz, '.modal__btn', MIN_TOUCH_TARGET);

    shell.closeProfiles();
  });

  it('DÍVIDA: a aba do modal mede 43px, e não os 44 que o comentário promete', () => {
    // Achado desta rodada, **não corrigido aqui**.
    //
    // `tab-nav.component.scss` diz, em comentário: "A aba já tem 44px de
    // altura pelo `padding`". Ela não tem. `0.75rem` de padding em cima e
    // embaixo (24px) mais a borda de 2px mais a linha de 13px dão **43px** —
    // um pixel abaixo do mínimo do WCAG 2.5.5, e do único controle do remote
    // que depende do próprio padding em vez do mixin `touch-target`.
    //
    // Um pixel não quebra ninguém; o que incomoda é o comentário afirmar o
    // contrário do que o navegador mede, porque é com ele que a próxima pessoa
    // vai decidir não mexer. A correção é `min-height: 2.75rem` no
    // `&__tab`, e é do dono da camada.
    //
    // **Escrito para quebrar quando a correção entrar.**
    TestBed.inject(ShellStateService).openPlayerProfile('aspas');

    const fixture = TestBed.createComponent(LayoutComponent);

    fixture.detectChanges();

    const abas = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[role="tab"]')
    );

    expect(abas.length).toBeGreaterThan(1);

    for (const aba of abas) {
      const altura = aba.getBoundingClientRect().height;

      // O piso: não pode piorar. Uma "compactação" do padding cairia aqui.
      expect(altura)
        .withContext(`aba "${ aba.textContent?.trim() }" encolheu além dos 43px conhecidos`)
        .toBeGreaterThanOrEqual(MIN_TOUCH_TARGET - 1);
      // E o teto: quando a aba alcançar 44, este teste cai e deve ser trocado
      // pela asserção de verdade (`>= MIN_TOUCH_TARGET`).
      expect(altura)
        .withContext('a aba chegou aos 44px: troque este teste pela asserção direta')
        .toBeLessThan(MIN_TOUCH_TARGET);
    }

    TestBed.inject(ShellStateService).closeProfiles();
  });
});
