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
      'Todos',
      'OFICIAL',
      'RUMOR',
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
