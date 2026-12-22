import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { MATCHES } from '../../../schedule/data/schedule.fixture';
import { LivePlayComponent } from './live-play.component';

describe('LivePlayComponent', () => {
  let fixture: ComponentFixture<LivePlayComponent>;
  let el: HTMLElement;
  let shell: ShellStateService;

  const ptNaAgenda = MATCHES.filter((match) => match.status === 'live').length;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LivePlayComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    shell = TestBed.inject(ShellStateService);
    shell.clearFilters();

    fixture = TestBed.createComponent(LivePlayComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  function cards(): HTMLElement[] {
    return Array.from(el.querySelectorAll('app-match-card'));
  }

  function abertos(): HTMLElement[] {
    return Array.from(el.querySelectorAll('.match--expanded'));
  }

  it('lista só o que está ao vivo', () => {
    expect(ptNaAgenda).withContext('fixture sem série ao vivo').toBeGreaterThan(0);
    expect(cards().length).toBe(ptNaAgenda);

    // Nenhum card de partida futura ou encerrada atravessou o recorte: as duas
    // escreveriam outro rótulo de estado.
    expect(el.textContent).not.toContain('EM BREVE');
    expect(el.textContent).not.toContain('FINAL');
  });

  it('a primeira partida ao vivo já vem expandida', () => {
    expect(abertos().length).toBe(1);
    expect(cards()[0].querySelector('.match--expanded'))
      .withContext('o card aberto não é o primeiro')
      .toBeTruthy();
  });

  it('o painel aberto traz composição, destaques e o caminho para o Match Center', () => {
    const painel = el.querySelector('.match__panel');

    expect(painel).toBeTruthy();
    expect(painel!.querySelectorAll('app-match-roster').length).toBe(2);
    expect(painel!.textContent).toContain('Destaques');
    // `:not(--ghost)` porque o painel tem dois CTAs e o primeiro é o do
    // torneio; o Match Center é o preenchido, a ação óbvia do painel.
    expect(painel!.querySelector('.match__cta:not(.match__cta--ghost)')?.getAttribute('href'))
      .toContain('/match/');
  });

  it('o cabeçalho respeita o Sem Spoilers — o placar sai do DOM, não fica escondido', () => {
    // Um `display: none` deixaria o número ao alcance de quem abre o inspetor,
    // copia o texto da página ou usa um leitor de tela.
    expect(el.querySelector('.match__points')).toBeTruthy();

    shell.toggleSpoilerFree();
    fixture.detectChanges();

    expect(el.querySelector('.match__points')).toBeNull();
    expect(el.querySelector('.match__hidden')).toBeTruthy();
    // O rótulo de estado não é spoiler; o placar é.
    expect(el.textContent).toContain('AO VIVO');
  });

  it('clicar no cabeçalho recolhe o painel que nasceu aberto', () => {
    el.querySelector<HTMLButtonElement>('.match__summary')!.click();
    fixture.detectChanges();

    expect(abertos().length).toBe(0);
  });

  it('sem série ao vivo para os filtros, o vazio não manda para a agenda', () => {
    // Há partidas acontecendo; quem cortou foi o filtro. Oferecer "ver a
    // agenda" aqui responderia à pergunta errada.
    shell.setSearchQuery('zzzzz-nao-existe');
    fixture.detectChanges();

    expect(cards().length).toBe(0);
    expect(el.querySelector('.live__empty')?.textContent).toContain('filtros atuais');
    expect(el.querySelector('.live__empty-cta')).toBeNull();
  });

  it('o estado vazio de verdade oferece a agenda, relativa ao mount point', () => {
    // Só dá para chegar nele sem partida ao vivo nenhuma; aqui o que se guarda
    // é o link, que absoluto navegaria para fora do jogo dentro do Host.
    const componente = fixture.componentInstance as unknown as { scheduleLink: string[] };

    expect(componente.scheduleLink).toEqual(['schedule']);
  });

  it('não usa .container, que colidiria com o Bootstrap global do Host', () => {
    expect(el.querySelector('.container')).toBeNull();
  });
});
