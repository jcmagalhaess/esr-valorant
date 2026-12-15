import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CountdownComponent } from './countdown.component';

describe('CountdownComponent', () => {
  let fixture: ComponentFixture<CountdownComponent>;

  // Folga para o alvo não cair exatamente no limite: entre montar o alvo aqui
  // e o componente ler o relógio passam alguns milissegundos, e um alvo de
  // "3 h cravadas" vira 2 h 59 min 59 s no arredondamento para baixo.
  const FOLGA = 5_000;

  const build = (emMilissegundos: number) => {
    fixture = TestBed.createComponent(CountdownComponent);
    fixture.componentRef.setInput(
      'targetDate',
      new Date(Date.now() + emMilissegundos).toISOString()
    );
    fixture.detectChanges();
    return fixture.componentInstance;
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CountdownComponent]
    })
    .compileComponents();
  });

  it('should create', () => {
    expect(build(60_000 + FOLGA)).toBeTruthy();
  });

  it('mostra dias e horas quando falta mais de um dia', () => {
    const component = build(2 * 24 * 60 * 60_000 + 3 * 60 * 60_000 + FOLGA);

    expect(component.mode()).toBe('days-hours');
    expect(component.days()).toBe(2);
    expect(component.hours()).toBe(3);
    expect(fixture.nativeElement.textContent).toContain('2 d, 3 h');
  });

  it('troca para horas e minutos dentro de um dia', () => {
    const component = build(5 * 60 * 60_000 + 30 * 60_000 + FOLGA);

    expect(component.mode()).toBe('hours-minutes');
    expect(component.hours()).toBe(5);
    expect(component.minutes()).toBe(30);
  });

  it('troca só para minutos na última hora', () => {
    const component = build(20 * 60_000 + FOLGA);

    expect(component.mode()).toBe('minutes');
    expect(component.minutes()).toBe(20);
  });

  it('para em zero quando a data já passou, em vez de contar negativo', () => {
    const component = build(-60 * 60_000);

    expect(component.mode()).toBe('done');
    expect(component.days()).toBe(0);
    expect(component.minutes()).toBe(0);
  });

  it('agenda o intervalo em um minuto, e não em zero', () => {
    // O original avaliava o delay uma vez na montagem e nunca baixava a flag
    // de "primeira contagem", deixando o setInterval em 0ms — laço quente.
    const spy = spyOn(window, 'setInterval').and.callThrough();

    build(60 * 60_000 + FOLGA);

    expect(spy).toHaveBeenCalled();
    const [, delay] = spy.calls.mostRecent().args as [unknown, number];
    expect(delay).toBe(60_000);
  });
});
