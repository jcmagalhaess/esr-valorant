import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ClockService } from '../../../../core/state/clock.service';
import { CountdownComponent } from './countdown.component';

describe('CountdownComponent', () => {
  let fixture: ComponentFixture<CountdownComponent>;
  let clock: ClockService;

  // Âncora fixa: teste que lê o relógio da máquina passa de manhã e falha à
  // noite. Quem anda o tempo aqui é o `ClockService`, não `Date.now()`.
  const NOW = new Date('2026-01-01T12:00:00Z');

  const build = (targetMs: number) => {
    clock.set(NOW);

    fixture = TestBed.createComponent(CountdownComponent);
    fixture.componentRef.setInput(
      'targetDate',
      new Date(NOW.getTime() + targetMs).toISOString()
    );
    fixture.detectChanges();

    return fixture.componentInstance;
  };

  const text = () => (fixture.nativeElement as HTMLElement).textContent?.trim();

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CountdownComponent],
    }).compileComponents();

    clock = TestBed.inject(ClockService);
  });

  it('formata em HH:MM:SS', () => {
    build(2 * 3600_000 + 15 * 60_000 + 9_000);

    expect(text()).toBe('02:15:09');
  });

  it('acumula as horas em vez de virar dias, para o formato não mudar', () => {
    // 50h lê 50:00:00, e não 2d 02:00:00: a largura da coluna fica igual
    // conforme a partida se aproxima.
    build(50 * 3600_000);

    expect(text()).toBe('50:00:00');
  });

  it('anda a cada segundo a partir do relógio, sem timer próprio', () => {
    build(60_000);
    expect(text()).toBe('00:01:00');

    clock.set(new Date(NOW.getTime() + 1_000));
    fixture.detectChanges();

    expect(text()).toBe('00:00:59');
  });

  it('para em zero quando a data já passou, em vez de contar negativo', () => {
    const component = build(-3600_000);

    expect(component.done()).toBeTrue();
    expect(text()).toBe('00:00:00');
  });

  it('não renderiza NaN quando a data é inválida', () => {
    // Com data vinda de API isso deixa de ser hipótese: `new Date('x')` é
    // NaN, e a versão anterior pintava `NaN` na tela.
    fixture = TestBed.createComponent(CountdownComponent);
    fixture.componentRef.setInput('targetDate', 'nao-e-uma-data');
    fixture.detectChanges();

    expect(fixture.componentInstance.invalid()).toBeTrue();
    expect(text()).toBe('--:--:--');
    expect(text()).not.toContain('NaN');
  });

  it('não cria setInterval próprio', () => {
    // Cinco cards com cinco intervalos tiquetaqueiam em instantes diferentes,
    // e a mesma partida mostra segundos distintos em dois lugares.
    const spy = spyOn(window, 'setInterval').and.callThrough();

    build(3600_000);

    expect(spy).not.toHaveBeenCalled();
  });
});
