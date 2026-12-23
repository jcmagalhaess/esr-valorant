import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CatalogService } from '../../../../core/data/catalog.service';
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
    expect(painel!.textContent).toContain('Highlights');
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
    expect(el.textContent).toContain('LIVE');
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
    expect(el.querySelector('.live__empty')?.textContent).toContain('current filters');
    expect(el.querySelector('.live__empty-cta')).toBeNull();
  });

  it('sem nenhuma série ao vivo, o vazio convida para a agenda', async () => {
    // O ramo que era **inalcançável**: `_liveTotal` saía de `MATCHES`
    // importado direto do módulo, e nenhum dublê conseguia zerá-lo — enquanto
    // o fixture tivesse uma partida ao vivo, este trecho do template nunca
    // renderizava, nem em teste nem numa inspeção manual.
    //
    // Agora a tela lê pelo `CatalogService`, que é a emenda com a API, e o
    // estado vazio existe de verdade.
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [LivePlayComponent],
      providers: [
        provideRouter([]),
        {
          provide: CatalogService,
          useValue: {
            matches: () => MATCHES.filter((match) => match.status !== 'live'),
            liveMatches: () => [],
          },
        },
      ],
    }).compileComponents();

    const vazia = TestBed.createComponent(LivePlayComponent);

    vazia.detectChanges();

    const corpo = vazia.nativeElement as HTMLElement;

    expect(corpo.querySelectorAll('app-match-card').length).toBe(0);
    expect(corpo.querySelector('.live__empty')?.textContent).toContain('No live series right now');
    // O convite só faz sentido aqui: com filtro ativo ele responderia à
    // pergunta errada — ver o teste anterior.
    expect(corpo.querySelector('.live__empty-cta')).toBeTruthy();
    expect(corpo.querySelector('.live__empty-cta')?.getAttribute('href')).toBe('/schedule');
  });

  it('não usa .container, que colidiria com o Bootstrap global do Host', () => {
    expect(el.querySelector('.container')).toBeNull();
  });
});
