import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { MENU_SCHEDULE } from '../../../../shared/configs/menu.config';
import { ScheduleComponent } from './schedule.component';

describe('ScheduleComponent', () => {
  let component: ScheduleComponent;
  let fixture: ComponentFixture<ScheduleComponent>;
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ScheduleComponent],
      providers: [provideRouter([])],
    })
    .compileComponents();

    fixture = TestBed.createComponent(ScheduleComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('monta as duas seções da aba: mercado e grade de partidas', () => {
    expect(el.querySelector('app-transfers-carousel')).toBeTruthy();
    expect(el.querySelector('app-schedule-matches')).toBeTruthy();
  });

  it('não traz menu lateral próprio, que seria uma terceira coluna', () => {
    // A sidebar do shell (Play Now, Weekly Ranking, Leagues) já ocupa a coluna
    // da esquerda. Devolver um menu lateral aqui empurraria a lista de partidas
    // para uma terceira coluna, que é justamente o que o layout evita.
    expect(el.querySelector('app-schedule-card-live-now')).toBeNull();
    expect(el.querySelector('app-schedule-menu-region')).toBeNull();
    expect(el.querySelector('app-schedule-menu-events')).toBeNull();
  });

  it('renderiza as quatro abas', () => {
    const abas: HTMLAnchorElement[] = Array.from(
      el.querySelectorAll('.matches__tab')
    );

    expect(abas.map((a) => a.textContent?.trim())).toEqual(
      MENU_SCHEDULE.map((m) => m.label)
    );
  });

  it('mantém as abas relativas, para não escapar do mount point no shell', () => {
    for (const link of MENU_SCHEDULE) {
      expect(link.route.startsWith('/')).toBeFalse();
    }
  });

  it('não usa .container, que colidiria com o Bootstrap global do shell', () => {
    expect(el.querySelector('.container')).toBeNull();
  });
});
