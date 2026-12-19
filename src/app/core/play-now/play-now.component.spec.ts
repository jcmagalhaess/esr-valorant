import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PlayNowComponent } from './play-now.component';

describe('PlayNowComponent', () => {
  let fixture: ComponentFixture<PlayNowComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PlayNowComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(PlayNowComponent);
    fixture.detectChanges();
  });

  it('mostra a partida ao vivo com liga e placar', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(text).toContain('VCT Americas');
    expect(text).toContain('LEVIATÁN');
    expect(text).toContain('SENTINELS');
  });

  it('leva ao Match Center por rota relativa, para não escapar do mount point', () => {
    // Uma rota absoluta funcionaria rodando sozinho e, dentro do Host,
    // navegaria para fora do jogo. Mesmo guarda que existe para MENU_SCHEDULE.
    const link = fixture.componentInstance.matchCenterLink;

    expect(link.length).toBeGreaterThan(0);
    expect(link[0].startsWith('/')).toBeFalse();
  });
});
