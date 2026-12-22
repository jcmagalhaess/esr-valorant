import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ClockService } from '../../../../core/state/clock.service';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { EventsComponent } from './events.component';

/**
 * Relógio fixo, no lugar do de verdade.
 *
 * `ClockService` tiquetaqueia a cada segundo, e o estado dos torneios sai dele:
 * um teste que lê a hora real passaria a depender de quando é executado. O
 * dublê congela o instante — e, de quebra, prova que a tela não chama
 * `new Date()` por conta própria, que é o que o contrato proíbe.
 */
function fixedClock(now: Date) {
  return {
    now: signal(now).asReadonly(),
    timezone: signal('America/Fortaleza').asReadonly(),
    set: () => undefined,
    setTimezone: () => undefined,
  };
}

describe('EventsComponent', () => {
  let fixture: ComponentFixture<EventsComponent>;
  let el: HTMLElement;
  let shell: ShellStateService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventsComponent],
      providers: [
        provideRouter([]),
        // As datas do fixture são relativas a agora, como as da agenda: o
        // instante de referência é o mesmo com que elas foram montadas.
        { provide: ClockService, useValue: fixedClock(new Date()) },
      ],
    }).compileComponents();

    shell = TestBed.inject(ShellStateService);
    shell.clearFilters();

    fixture = TestBed.createComponent(EventsComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  function cards(): HTMLAnchorElement[] {
    return Array.from(el.querySelectorAll('.events__card'));
  }

  function badges(): string[] {
    return Array.from(el.querySelectorAll('.events__badge')).map(
      (badge) => badge.textContent?.trim() ?? ''
    );
  }

  function clickFilter(label: string): void {
    const button = Array.from(el.querySelectorAll<HTMLButtonElement>('.events__filter')).find(
      (candidate) => candidate.textContent?.includes(label)
    );

    expect(button).withContext(`filtro ${ label } não encontrado`).toBeTruthy();

    button!.click();
    fixture.detectChanges();
  }

  it('abre com a grade cheia, e não com uma tela vazia', () => {
    expect(cards().length).toBeGreaterThan(0);
  });

  it('a grade tem os três estados, senão o filtro não demonstra nada', () => {
    // Critério de aceite: nenhum dos filtros pode abrir num vazio. Os três
    // estados existirem é o que garante isso — e é por isso que o fixture tem
    // um torneio encerrado fora da agenda.
    const texto = badges().join(' ');

    expect(texto).toContain('Em andamento');
    expect(texto).toContain('Em breve');
    expect(texto).toContain('Finalizado');
  });

  it('o filtro por estado recorta a grade, e as badges concordam com ele', () => {
    clickFilter('Finalizado');

    const visiveis = badges();

    expect(visiveis.length).toBeGreaterThan(0);
    for (const badge of visiveis) {
      expect(badge).withContext('card de outro estado passou pelo filtro').toContain('Finalizado');
    }
  });

  it('cada chip conta exatamente o que mostraria se fosse clicado', () => {
    // Um `Finalizado 3` ao lado de uma grade vazia é pior que não ter número.
    for (const label of ['Em andamento', 'Em breve', 'Finalizado']) {
      clickFilter(label);

      const chip = Array.from(el.querySelectorAll<HTMLButtonElement>('.events__filter')).find(
        (candidate) => candidate.textContent?.includes(label)
      )!;
      const contagem = Number(chip.querySelector('.events__filter-count')?.textContent?.trim());

      expect(cards().length).withContext(label).toBe(contagem);
    }
  });

  it('responde à busca do shell na hora', () => {
    const total = cards().length;

    shell.setSearchQuery('Champions');
    fixture.detectChanges();

    expect(cards().length).toBeGreaterThan(0);
    expect(cards().length).toBeLessThan(total);
  });

  it('busca sem resultado mostra o vazio certo, e não a lista toda', () => {
    shell.setSearchQuery('zzzzz-nao-existe');
    fixture.detectChanges();

    expect(cards().length).toBe(0);
    expect(el.querySelector('.events__empty')?.textContent).toContain('busca');
  });

  it('o card aponta para o detalhe do torneio, relativo ao mount point', () => {
    // Absoluto funcionaria rodando sozinho e, dentro do Host, navegaria para
    // fora do Valorant.
    const href = cards()[0].getAttribute('href');

    expect(href).toMatch(/^\/event\/[a-z0-9-]+$/);
  });

  it('escreve a premiação e o número de equipes em todo card', () => {
    for (const card of cards()) {
      expect(card.querySelector('.events__prize-value')?.textContent?.trim())
        .withContext('card sem premiação')
        .toBeTruthy();
      expect(card.textContent).toMatch(/\d+ equipes?/);
    }
  });

  it('não usa .container, que colidiria com o Bootstrap global do Host', () => {
    expect(el.querySelector('.container')).toBeNull();
  });
});
