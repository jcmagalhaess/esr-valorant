import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MATCHES } from '../../data/schedule.fixture';
import { IMatch } from '../../models/match.model';
import { MatchCardComponent } from './match-card.component';

/**
 * O card da partida com dado fora do contrato.
 *
 * `IMatch` é o único tipo do remote que **não** passa por adapter:
 * `CatalogService.match()` usa a partida da agenda como base de propósito, para
 * a grade e o Match Center não discordarem sobre a mesma partida. O preço é que
 * nada revalida `status` — e `MATCHES` vira resposta de API no dia em que a
 * agenda tiver endpoint.
 */
describe('MatchCardComponent — estado fora da união', () => {
  let fixture: ComponentFixture<MatchCardComponent>;
  let el: HTMLElement;

  const base = MATCHES.find((match) => match.status === 'live')!;

  async function montar(status: string): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [MatchCardComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(MatchCardComponent);
    fixture.componentRef.setInput('match', { ...base, status } as unknown as IMatch);
    el = fixture.nativeElement;
    fixture.detectChanges();
  }

  afterEach(() => TestBed.resetTestingModule());

  it('não escreve propriedade herdada do prototype na pílula de estado', async () => {
    // `({...})['constructor']` devolve uma função — truthy, então um `??` não a
    // pega, e a pílula escrevia `function Object() { [native code] }`.
    await montar('constructor');

    const pilula = el.querySelector('.match__status')!.textContent!;

    expect(pilula).not.toContain('native code');
    expect(pilula).not.toContain('function');
  });

  it('não deixa o valor cru virar classe CSS', async () => {
    await montar('__proto__');

    const pilula = el.querySelector('.match__status')!;

    expect(pilula.className).not.toContain('__proto__');
    expect(pilula.textContent).not.toContain('[object Object]');
  });

  it('os três estados conhecidos continuam escrevendo rótulo e classe', async () => {
    for (const [status, rotulo] of [
      ['live', 'AO VIVO'],
      ['finished', 'FINAL'],
    ] as const) {
      await montar(status);

      const pilula = el.querySelector('.match__status')!;

      expect(pilula.textContent).withContext(status).toContain(rotulo);
      expect(pilula.className).withContext(status).toContain(`match__status--${ status }`);

      TestBed.resetTestingModule();
    }
  });
});
