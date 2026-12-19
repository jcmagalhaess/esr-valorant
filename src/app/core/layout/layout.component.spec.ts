import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { WEEKLY_RANKING } from '../data/shell.fixture';
import { ShellStateService } from '../state/shell-state.service';
import { LayoutComponent } from './layout.component';

describe('LayoutComponent', () => {
  let fixture: ComponentFixture<LayoutComponent>;
  let shell: ShellStateService;
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LayoutComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(LayoutComponent);
    shell = TestBed.inject(ShellStateService);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('monta as duas colunas: sidebar e área principal', () => {
    expect(el.querySelector('.shell__sidebar')).toBeTruthy();
    expect(el.querySelector('.shell__main')).toBeTruthy();
  });

  it('põe os três cards na sidebar', () => {
    const sidebar = el.querySelector('.shell__sidebar');

    expect(sidebar?.querySelector('val-play-now')).toBeTruthy();
    expect(sidebar?.querySelector('val-weekly-ranking')).toBeTruthy();
    expect(sidebar?.querySelector('val-leagues')).toBeTruthy();
  });

  it('põe a barra de filtros acima do outlet, e não na sidebar', () => {
    const main = el.querySelector('.shell__main');

    expect(main?.querySelector('val-filter-bar')).toBeTruthy();
    expect(main?.querySelector('router-outlet')).toBeTruthy();
    expect(el.querySelector('.shell__sidebar val-filter-bar')).toBeNull();
  });

  it('não usa .container, que colidiria com o Bootstrap global do Host', () => {
    expect(el.querySelector('.container')).toBeNull();
  });

  describe('perfil do jogador', () => {
    it('fica fora da tela até alguém abrir', () => {
      expect(el.querySelector('val-player-profile')).toBeNull();
    });

    it('abre em camada, sem mexer no outlet', () => {
      shell.openPlayerProfile(WEEKLY_RANKING[0].id);
      fixture.detectChanges();

      expect(el.querySelector('val-player-profile')).toBeTruthy();
      // A tela de baixo continua montada: é modal, não navegação.
      expect(el.querySelector('.shell__main router-outlet')).toBeTruthy();
    });

    it('fecha e some', () => {
      shell.openPlayerProfile(WEEKLY_RANKING[0].id);
      fixture.detectChanges();

      shell.closeProfiles();
      fixture.detectChanges();

      expect(el.querySelector('val-player-profile')).toBeNull();
    });
  });

  describe('navegação entre perfis', () => {
    it('renderiza só o topo da pilha, nunca dois diálogos', () => {
      // Dois na tela deixariam o `Esc` ambíguo e prenderiam o foco no de baixo.
      shell.openPlayerProfile(WEEKLY_RANKING[0].id);
      shell.openTeamProfile('leviatan');
      fixture.detectChanges();

      expect(el.querySelector('val-team-profile')).toBeTruthy();
      expect(el.querySelector('val-player-profile')).toBeNull();
    });

    it('voltar devolve o perfil anterior em vez de fechar tudo', () => {
      shell.openPlayerProfile(WEEKLY_RANKING[0].id);
      shell.openTeamProfile('leviatan');
      fixture.detectChanges();

      shell.backProfile();
      fixture.detectChanges();

      expect(el.querySelector('val-player-profile')).toBeTruthy();
      expect(el.querySelector('val-team-profile')).toBeNull();
    });

    it('Esc fecha a camada inteira, e não um passo', () => {
      // Quem aperta `Esc` quer sair do modal, não navegar dentro dele.
      shell.openPlayerProfile(WEEKLY_RANKING[0].id);
      shell.openTeamProfile('leviatan');

      shell.closeProfiles();
      fixture.detectChanges();

      expect(el.querySelector('val-player-profile')).toBeNull();
      expect(el.querySelector('val-team-profile')).toBeNull();
    });
  });
});
