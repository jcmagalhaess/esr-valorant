import { ComponentFixture, TestBed } from '@angular/core/testing';
import { WEEKLY_RANKING } from '../data/shell.fixture';
import { ShellStateService } from '../state/shell-state.service';
import { WeeklyRankingComponent } from './weekly-ranking.component';

describe('WeeklyRankingComponent', () => {
  let fixture: ComponentFixture<WeeklyRankingComponent>;
  let shell: ShellStateService;
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WeeklyRankingComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(WeeklyRankingComponent);
    shell = TestBed.inject(ShellStateService);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('destaca o #1 em card próprio e deixa do #2 ao #5 na lista compacta', () => {
    expect(el.querySelector('.ranking__hero')).toBeTruthy();
    expect(el.querySelectorAll('.ranking__row').length).toBe(4);
  });

  it('mostra rating e ACS do #1', () => {
    const hero = el.querySelector('.ranking__hero')?.textContent ?? '';

    expect(hero).toContain('aspas');
    expect(hero).toContain('1.31');
    expect(hero).toContain('267');
  });

  it('formata rating sempre com duas casas, para a coluna não dançar', () => {
    // `1.3` e `1.30` têm larguras diferentes; com tabular-nums e duas casas
    // fixas, os cinco ratings ficam alinhados.
    const ratings = Array.from(el.querySelectorAll('.ranking__row-rating'));

    for (const rating of ratings) {
      expect(rating.textContent?.trim()).toMatch(/^\d\.\d{2}$/);
    }
  });

  it('todo jogador abre o perfil', () => {
    const buttons = Array.from(
      el.querySelectorAll<HTMLButtonElement>('.ranking__hero, .ranking__row')
    );

    expect(buttons.length).toBe(5);

    // Sobe o `id`, e não o objeto: o ranking conhece um recorte do jogador, e
    // mandar esse recorte faria o mesmo perfil abrir pela metade vindo daqui.
    buttons[0].click();
    expect(shell.openProfile()).toEqual({ kind: 'player', id: 'aspas' });

    buttons[3].click();
    expect(shell.openProfile()?.id).toBe(WEEKLY_RANKING[3].id);
  });

  it('cai nas iniciais quando o avatar do agente não carrega', () => {
    // `assets/img/agents` ainda não existe, então este é o caminho normal
    // hoje — e o slot precisa manter o tamanho para a lista não saltar.
    const img = el.querySelector<HTMLImageElement>('.ranking__hero img');

    expect(img).toBeTruthy();

    img!.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(el.querySelector('.ranking__hero img')).toBeNull();
    expect(el.querySelector('.ranking__hero .ranking__initials')?.textContent?.trim()).toBe('AS');
  });
});
