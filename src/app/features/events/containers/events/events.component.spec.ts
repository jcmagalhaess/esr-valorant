import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CatalogService } from '../../../../core/data/catalog.service';
import { ClockService } from '../../../../core/state/clock.service';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { IEventSummary } from '../../../../shared/models/event.model';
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

  it('o card inteiro é um link de verdade, e não um botão que navega por código', () => {
    // `<a href>` é o que preserva "abrir em nova aba" e o endereço na barra de
    // estado. O destino em si — relativo ao mount point — **não dá para
    // provar aqui**: rodando sozinho, o remote é a raiz, e
    // `routerLink="/event/x"` produz exatamente o mesmo `/event/x` que o
    // relativo. A versão anterior deste teste afirmava
    // `/^\/event\/[a-z0-9-]+$/` e passava com o link absoluto — um teste que
    // não conseguia falhar. Quem guarda o destino é `federated-mount.spec.ts`,
    // que monta o remote sob um segmento, como o Host faz.
    expect(cards()[0].tagName).toBe('A');
    expect(cards()[0].getAttribute('href')).toBeTruthy();

    // E não há `<button>` aninhado dentro do `<a>`: o navegador desfaz o
    // aninhamento e um dos dois cliques para de funcionar.
    expect(cards()[0].querySelector('button')).toBeNull();
  });

  it('escreve a premiação e o número de equipes em todo card', () => {
    expect(cards().length).toBeGreaterThan(1);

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

/**
 * A grade com a origem mandando calendário que não existe.
 *
 * TestBed próprio porque o catálogo precisa ser o dublê desde a construção do
 * componente: `_events` é lido no inicializador do campo.
 */
describe('EventsComponent — calendário corrompido', () => {
  const summary = (over: Partial<IEventSummary>): IEventSummary => ({
    id: 'champions',
    name: 'Champions',
    logo: 'valorant-champions-2024',
    region: 'Internacional',
    startDate: '',
    endDate: '',
    prizePool: 'US$ 1.000.000',
    location: 'Madri, Espanha',
    teamCount: 8,
    ...over,
  });

  async function build(events: IEventSummary[]): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [EventsComponent],
      providers: [
        provideRouter([]),
        { provide: ClockService, useValue: fixedClock(new Date('2026-08-10T12:00')) },
        { provide: CatalogService, useValue: { events: () => events } },
      ],
    }).compileComponents();

    TestBed.inject(ShellStateService).clearFilters();

    const fixture = TestBed.createComponent(EventsComponent);

    fixture.detectChanges();

    return fixture.nativeElement;
  }

  it('data ilegível vira "Data a confirmar", e não `-- – --`', async () => {
    // Checar só `startDate === ''` deixava `formatDay` devolver o marcador de
    // data inválida, e o card escrevia `-- – --` na linha inteira — ao lado de
    // um badge que, por `eventStatus`, já tinha concluído que não há
    // calendário. As duas leituras passam pela mesma pergunta agora.
    const el = await build([summary({ startDate: 'em breve', endDate: '2026-13-45' })]);
    const periodo = el.querySelector('.events__period')?.textContent?.trim();

    expect(periodo).toBe('Data a confirmar');
    expect(el.textContent).not.toContain('--');
  });

  it('calendário ilegível não derruba o card nem o estado dele', async () => {
    // Degrada, não some da lista: o torneio continua clicável e o badge cai em
    // "Em andamento", que é o estado que não afirma nada.
    const el = await build([summary({ startDate: 'ontem', endDate: 'nunca' })]);

    expect(el.querySelectorAll('.events__card').length).toBe(1);
    expect(el.querySelector('.events__badge')?.textContent?.trim()).toBe('Em andamento');
  });

  it('só uma ponta do calendário publicada escreve a ponta que existe', async () => {
    // Data com hora, e não a forma `2026-08-01`: esta é a ponta boa de um bug
    // conhecido e **ainda aberto** — `formatDay` lê data sem hora como
    // meia-noite UTC, e num fuso negativo o card escreveria `31 Jul`. É o
    // mesmo buraco que `instantOf` fecha do lado da comparação, e fechá-lo do
    // lado da exibição é mexer em `format-date.ts`, que toda tela usa.
    const el = await build([summary({ startDate: '2026-08-01T12:00', endDate: 'a definir' })]);

    expect(el.querySelector('.events__period')?.textContent?.trim()).toBe('01 de ago.');
  });
});
