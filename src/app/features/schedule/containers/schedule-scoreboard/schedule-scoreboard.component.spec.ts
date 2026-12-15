import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ScheduleScoreboardComponent } from './schedule-scoreboard.component';

describe('ScheduleScoreboardComponent', () => {
  let component: ScheduleScoreboardComponent;
  let fixture: ComponentFixture<ScheduleScoreboardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ScheduleScoreboardComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ScheduleScoreboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('renderiza uma linha por partida sob o cabeçalho da liga', () => {
    const el = fixture.nativeElement;

    expect(el.querySelector('.scoreboard__title-name').textContent).toContain('VCT Americas');
    expect(el.querySelectorAll('.scoreboard__item').length).toBe(component.matches.length);
  });

  it('destaca o lado vencedor de cada partida', () => {
    const items: HTMLElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('.scoreboard__item')
    );

    // Primeira partida: vitória do time visitante.
    expect(items[0].querySelector('.scoreboard__mold--active-right')).toBeTruthy();
    expect(items[0].querySelector('.scoreboard__mold--active-left')).toBeNull();

    // Segunda: vitória do time da casa.
    expect(items[1].querySelector('.scoreboard__mold--active-left')).toBeTruthy();
    expect(items[1].querySelector('.scoreboard__mold--active-right')).toBeNull();
  });

  it('marca exatamente um placar como ativo por partida', () => {
    const items: HTMLElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('.scoreboard__item')
    );

    for (const item of items) {
      expect(item.querySelectorAll('.scoreboard__score-item--active').length).toBe(1);
    }
  });
});
