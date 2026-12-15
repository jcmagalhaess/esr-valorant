import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { MENU_SCHEDULE } from '../../../../shared/configs/menu.config';
import { ScheduleComponent } from './schedule.component';

describe('ScheduleComponent', () => {
  let component: ScheduleComponent;
  let fixture: ComponentFixture<ScheduleComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ScheduleComponent],
      providers: [provideRouter([])],
    })
    .compileComponents();

    fixture = TestBed.createComponent(ScheduleComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('monta o menu lateral e a área de partidas', () => {
    const el = fixture.nativeElement;

    expect(el.querySelector('app-schedule-card-live-now')).toBeTruthy();
    expect(el.querySelector('app-schedule-menu-region')).toBeTruthy();
    expect(el.querySelector('app-schedule-menu-events')).toBeTruthy();
    expect(el.querySelector('app-schedule-matches')).toBeTruthy();
  });

  it('renderiza as quatro abas', () => {
    const abas: HTMLAnchorElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('.menu .btn')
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
    expect(fixture.nativeElement.querySelector('.container')).toBeNull();
  });
});
