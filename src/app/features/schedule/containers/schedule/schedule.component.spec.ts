import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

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

  it('renderiza a sub-navegação de Schedule', () => {
    const links: HTMLAnchorElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('.schedule__scoreboard-item')
    );

    expect(links.length).toBe(component.navLinks.length);
    expect(links.map((a) => a.textContent?.trim())).toEqual([
      'All', 'Completed', 'On Going', 'Upcoming',
    ]);
  });

  it('mantém as abas relativas, para não escapar do mount point no shell', () => {
    // Uma href absoluta aqui sairia de /valorant quando federado no shell.
    for (const link of component.navLinks) {
      expect(link.route.startsWith('/')).toBeFalse();
    }
  });
});
