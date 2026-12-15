import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, ParamMap } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

import { MATCHES } from '../../data/schedule.fixture';
import { ViewMatchesComponent } from './view-matches.component';

describe('ViewMatchesComponent', () => {
  let fixture: ComponentFixture<ViewMatchesComponent>;
  let params: BehaviorSubject<ParamMap>;

  const build = async (filter: string) => {
    params = new BehaviorSubject(convertToParamMap({ filter }));

    await TestBed.configureTestingModule({
      imports: [ViewMatchesComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: params,
            snapshot: { paramMap: convertToParamMap({ filter }) },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ViewMatchesComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  };

  afterEach(() => TestBed.resetTestingModule());

  it('lista todas as partidas em "all"', async () => {
    const component = await build('all');

    expect(component.matches().length).toBe(MATCHES.length);
    expect(fixture.nativeElement.querySelectorAll('.match').length).toBe(MATCHES.length);
  });

  it('mostra só a partida ao vivo em "live-now"', async () => {
    const component = await build('live-now');

    expect(component.matches().every((m) => m.status === 'live')).toBeTrue();
    expect(fixture.nativeElement.textContent).toContain('Live');
  });

  it('mostra só partidas encerradas em "results"', async () => {
    const component = await build('results');

    expect(component.matches().every((m) => m.status === 'finished')).toBeTrue();
  });

  it('marca como vencedor o time certo de cada lado', async () => {
    await build('results');

    const placares: HTMLElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('.match__scoreboard p')
    );
    // LEVIATÁN 2 x 0 G2: o vencedor é o primeiro. O template original lia
    // `team1.winner` nos dois lados, marcando o perdedor junto.
    const vencedores = placares.filter((p) => p.classList.contains('winner'));

    expect(vencedores.length).toBe(1);
    expect(vencedores[0].textContent?.trim()).toBe('2');
  });

  it('mostra o countdown apenas nas partidas futuras', async () => {
    await build('upcoming');

    const linhas = fixture.nativeElement.querySelectorAll('.match');
    const countdowns = fixture.nativeElement.querySelectorAll('app-countdown');

    expect(countdowns.length).toBe(linhas.length);
  });

  it('reage à troca de aba sem remontar', async () => {
    const component = await build('all');
    expect(component.matches().length).toBe(MATCHES.length);

    params.next(convertToParamMap({ filter: 'live-now' }));
    fixture.detectChanges();

    expect(component.matches().every((m) => m.status === 'live')).toBeTrue();
  });
});
