import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { TRANSFERS } from '../../data/transfers.fixture';
import { TRANSFER_FILTERS } from '../../models/transfer.model';
import { TransfersCarouselComponent } from './transfers-carousel.component';

describe('TransfersCarouselComponent', () => {
  let fixture: ComponentFixture<TransfersCarouselComponent>;
  let component: TransfersCarouselComponent;
  let shell: ShellStateService;
  let el: HTMLElement;

  const chips = () => Array.from(el.querySelectorAll<HTMLButtonElement>('.market__chip'));
  const cards = () => Array.from(el.querySelectorAll('app-transfer-card'));
  const arrows = () => Array.from(el.querySelectorAll<HTMLButtonElement>('.market__arrow'));
  const track = () => el.querySelector<HTMLElement>('.market__track')!;

  /**
   * A captura de ponteiro é estubada porque o `pointerId` destes eventos não
   * existe de verdade: `setPointerCapture` com um ponteiro inativo lança
   * `NotFoundError` no Chrome, e o teste morreria no meio do arrasto.
   */
  const stubCapture = (element: HTMLElement) => {
    let captured = false;

    spyOn(element, 'setPointerCapture').and.callFake(() => { captured = true; });
    spyOn(element, 'releasePointerCapture').and.callFake(() => { captured = false; });
    spyOn(element, 'hasPointerCapture').and.callFake(() => captured);
  };

  const pointer = (type: string, clientX: number) =>
    new PointerEvent(type, { pointerId: 1, clientX, isPrimary: true, button: 0, bubbles: true });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TransfersCarouselComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TransfersCarouselComponent);
    component = fixture.componentInstance;
    shell = TestBed.inject(ShellStateService);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('mostra os quatro filtros, na ordem declarada', () => {
    expect(chips().map((c) => c.textContent?.trim())).toEqual([
      'All',
      'OFFICIAL',
      'RUMOUR',
      'FREE AGENT',
    ]);
  });

  it('nasce em "Todos", com um card por transferência', () => {
    expect(component.activeFilter()).toBe('all');
    expect(cards().length).toBe(TRANSFERS.length);
  });

  it('filtra ao clicar no chip', () => {
    const oficiais = TRANSFERS.filter((t) => t.status === 'official').length;

    chips()[1].click();
    fixture.detectChanges();

    expect(shell.transferFilter()).toBe('official');
    expect(cards().length).toBe(oficiais);
  });

  it('expõe o filtro ativo por aria-pressed, e não só por cor', () => {
    chips()[2].click();
    fixture.detectChanges();

    expect(chips()[2].getAttribute('aria-pressed')).toBe('true');
    expect(chips()[0].getAttribute('aria-pressed')).toBe('false');
  });

  it('ignora filtro fora da lista fechada', () => {
    component.select('__proto__');
    fixture.detectChanges();

    expect(component.activeFilter()).toBe('all');
    expect(cards().length).toBe(TRANSFERS.length);
  });

  it('desabilita "anterior" na primeira página', () => {
    const [anterior] = arrows();

    expect(component.page()).toBe(0);
    expect(anterior.disabled).toBeTrue();
  });

  it('rola o trilho em vez de recalcular transform', () => {
    // O trilho é um contêiner com rolagem nativa; os botões só pedem o
    // scroll. É o que faz swipe e roda do mouse funcionarem de graça.
    const track = el.querySelector<HTMLElement>('.market__track')!;
    const spy = spyOn(track, 'scrollTo');

    component.pages.set(3);
    component.next();

    expect(spy).toHaveBeenCalled();
    expect(component.page()).toBe(1);
  });

  describe('arrasto', () => {
    it('move o trilho com o ponteiro e pousa numa página inteira ao soltar', () => {
      const el = track();

      stubCapture(el);
      const scrollTo = spyOn(el, 'scrollTo');

      component.pages.set(3);

      el.dispatchEvent(pointer('pointerdown', 400));
      expect(component.dragging()).toBeTrue();

      el.dispatchEvent(pointer('pointermove', 250));

      // O arrasto mexe no `scrollLeft` de verdade: puxar para a esquerda
      // avança o trilho, como pegar na tira de cards e empurrar.
      expect(el.scrollLeft).toBeGreaterThan(0);

      el.dispatchEvent(pointer('pointerup', 250));

      expect(component.dragging()).toBeFalse();
      // Parar onde a mão parou deixaria meio card à mostra; o pouso é em
      // múltiplo de `clientWidth`, como nas setas.
      expect(scrollTo).toHaveBeenCalled();
      expect(scrollTo.calls.mostRecent().args[0]).toEqual(
        jasmine.objectContaining({ left: component.page() * el.clientWidth })
      );
    });

    it('engole o clique que vem depois do arrasto', () => {
      // Soltar em cima de um card abriria o perfil de quem passou por baixo
      // do dedo — o arrasto não é um clique.
      const el = track();
      const alvo = el.querySelector<HTMLButtonElement>('.transfer__player')!;

      stubCapture(el);
      spyOn(el, 'scrollTo');

      el.dispatchEvent(pointer('pointerdown', 400));
      el.dispatchEvent(pointer('pointermove', 250));
      el.dispatchEvent(pointer('pointerup', 250));

      alvo.click();

      expect(shell.openProfile()).toBeNull();
    });

    it('deixa passar o clique quando o ponteiro não andou', () => {
      const el = track();
      const alvo = el.querySelector<HTMLButtonElement>('.transfer__player')!;

      stubCapture(el);

      el.dispatchEvent(pointer('pointerdown', 400));
      el.dispatchEvent(pointer('pointerup', 400));

      alvo.click();

      expect(shell.openProfile()?.kind).toBe('player');
    });

    it('termina o arrasto quando o sistema toma o ponteiro', () => {
      // `pointercancel` acontece com gesto do navegador ou chamada entrando;
      // sem tratá-lo o trilho ficaria preso em "arrastando" para sempre.
      const el = track();

      stubCapture(el);
      spyOn(el, 'scrollTo');

      el.dispatchEvent(pointer('pointerdown', 400));
      el.dispatchEvent(pointer('pointercancel', 400));

      expect(component.dragging()).toBeFalse();
    });
  });

  it('volta para a primeira página ao trocar de filtro', () => {
    component.pages.set(3);
    component.goTo(2);
    expect(component.page()).toBe(2);

    component.select('rumor');

    expect(component.page()).toBe(0);
  });

  it('sobrevive a passar por todos os filtros', () => {
    // O trilho deixa de existir no DOM quando um filtro não tem resultados, e
    // medir um `viewChild.required` nesse momento lançaria. Percorrer os
    // quatro cobre a transição nos dois sentidos.
    for (const filter of TRANSFER_FILTERS) {
      expect(() => {
        component.select(filter);
        fixture.detectChanges();
      }).not.toThrow();
    }

    expect(el.querySelector('.market')).toBeTruthy();

    // O laço termina no último filtro; voltar a "Todos" prova que a ida e a
    // volta funcionam, e não só a ida.
    component.select('all');
    fixture.detectChanges();

    expect(cards().length).toBe(TRANSFERS.length);
  });
});
