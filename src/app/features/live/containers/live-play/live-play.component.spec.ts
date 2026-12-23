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

  it('o painel aberto traz composição e destaques', () => {
    const painel = el.querySelector('.match__panel');

    expect(painel).toBeTruthy();
    expect(painel!.querySelectorAll('app-match-roster').length).toBe(2);
    expect(painel!.textContent).toContain('Destaques');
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

  it('mexer na busca sem mudar a lista não reabre o painel que a pessoa fechou', () => {
    // `matches` é `computed` e devolve array novo a cada recomputação; com o
    // array como `source` do `linkedSignal`, a comparação por referência
    // reabria o painel a cada tecla. Sob Sem Spoilers isso vira política: a
    // tela reabriria sozinha o painel que carrega o detalhe da partida.
    el.querySelector<HTMLButtonElement>('.match__summary')!.click();
    fixture.detectChanges();

    shell.setSearchQuery('a');
    fixture.detectChanges();
    shell.setSearchQuery('');
    fixture.detectChanges();

    expect(abertos().length).toBe(0);
  });

  it('mas uma lista de verdade diferente devolve a abertura para a primeira', () => {
    // O outro lado da moeda: quando a lista muda, o id aberto pode ter saído da
    // tela — e aí ficaria um painel aberto invisível e nenhum card visível
    // aberto.
    shell.setSearchQuery('zzzzz-nao-existe');
    fixture.detectChanges();
    shell.setSearchQuery('');
    fixture.detectChanges();

    expect(abertos().length).toBe(1);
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

  it('o vazio de verdade é inalcançável por teste — e isso é a dívida, não o teste', () => {
    // O CTA "Ver a agenda" só aparece quando **não há nenhuma série ao vivo**,
    // e `_liveTotal` sai de `MATCHES` importado direto do módulo de fixture, e
    // não do `CatalogService`. Não há dublê possível: enquanto o fixture tiver
    // uma partida ao vivo, este ramo do template nunca renderiza — nem aqui,
    // nem numa inspeção manual.
    //
    // A versão anterior deste teste contornava lendo `scheduleLink` do
    // componente e comparando com `['schedule']`: uma asserção sobre um campo
    // privado, que continuaria verde com o template escrevendo
    // `routerLink="/schedule"`. Trocar um teste que não consegue falhar por um
    // que **nomeia a lacuna** é o que mantém a lacuna visível até a tela passar
    // a ler pelo catálogo.
    expect(MATCHES.some((match) => match.status === 'live'))
      .withContext('se o fixture perder as partidas ao vivo, troque este teste pelo de verdade')
      .toBeTrue();
    expect(el.querySelector('.live__empty-cta')).toBeNull();
  });

  it('não usa .container, que colidiria com o Bootstrap global do Host', () => {
    expect(el.querySelector('.container')).toBeNull();
  });
});
