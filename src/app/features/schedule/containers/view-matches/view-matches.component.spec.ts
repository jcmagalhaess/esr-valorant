import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, ParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

import { ShellStateService } from '../../../../core/state/shell-state.service';
import { MATCHES } from '../../data/schedule.fixture';
import { ViewMatchesComponent } from './view-matches.component';

describe('ViewMatchesComponent', () => {
  let fixture: ComponentFixture<ViewMatchesComponent>;
  let shell: ShellStateService;
  let params: BehaviorSubject<ParamMap>;

  const build = async (filter: string) => {
    params = new BehaviorSubject(convertToParamMap({ filter }));

    await TestBed.configureTestingModule({
      imports: [ViewMatchesComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: params,
            snapshot: { paramMap: convertToParamMap({ filter }) },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ViewMatchesComponent);
    shell = TestBed.inject(ShellStateService);
    fixture.detectChanges();

    return fixture.componentInstance;
  };

  const el = () => fixture.nativeElement as HTMLElement;
  const cards = () => Array.from(el().querySelectorAll('app-match-card'));
  const html = () => el().innerHTML;

  afterEach(() => TestBed.resetTestingModule());

  describe('filtro por estado, vindo da rota', () => {
    it('lista todas as partidas em "all"', async () => {
      const component = await build('all');

      expect(component.matches().length).toBe(MATCHES.length);
      expect(cards().length).toBe(MATCHES.length);
    });

    it('mostra só a partida ao vivo em "live-now"', async () => {
      const component = await build('live-now');

      expect(component.matches().every((m) => m.status === 'live')).toBeTrue();
    });

    it('mostra só partidas encerradas em "results"', async () => {
      const component = await build('results');

      expect(component.matches().every((m) => m.status === 'finished')).toBeTrue();
    });

    it('reage à troca de aba sem remontar', async () => {
      const component = await build('all');
      expect(component.matches().length).toBe(MATCHES.length);

      params.next(convertToParamMap({ filter: 'live-now' }));
      fixture.detectChanges();

      expect(component.matches().every((m) => m.status === 'live')).toBeTrue();
    });
  });

  describe('filtro por região', () => {
    it('reduz a lista à região escolhida', async () => {
      const component = await build('all');

      shell.setRegion('emea');
      fixture.detectChanges();

      expect(component.matches().length).toBeGreaterThan(0);
      expect(component.matches().every((m) => m.region === 'emea')).toBeTrue();
    });

    it('ignora região fora da lista fechada', async () => {
      const component = await build('all');

      shell.setRegion('__proto__');
      fixture.detectChanges();

      expect(component.matches().length).toBe(MATCHES.length);
    });
  });

  describe('busca', () => {
    it('acha por nome de time', async () => {
      const component = await build('all');

      shell.setSearchQuery('fnatic');
      fixture.detectChanges();

      expect(component.matches().length).toBe(1);
      expect(component.matches()[0].team1.name).toBe('FNATIC');
    });

    it('acha por nickname de jogador', async () => {
      const component = await build('all');

      shell.setSearchQuery('aspas');
      fixture.detectChanges();

      expect(component.matches().length).toBeGreaterThan(0);
      expect(
        component.matches().every((m) =>
          [...m.team1.roster, ...m.team2.roster].some((p) => p.nickname === 'aspas')
        )
      ).toBeTrue();
    });

    it('trata metacaractere de regex como texto, sem quebrar', async () => {
      // A query vem de um campo livre: `(` viraria um padrão inválido se a
      // busca usasse RegExp.
      const component = await build('all');

      shell.setSearchQuery('LOUD (');
      fixture.detectChanges();

      expect(component.matches().length).toBe(0);
      expect(component.filteredOut()).toBeTrue();
    });

    it('distingue "aba vazia" de "filtros zeraram a lista"', async () => {
      const component = await build('all');

      expect(component.filteredOut()).toBeFalse();

      shell.setSearchQuery('time-que-nao-existe');
      fixture.detectChanges();

      expect(component.filteredOut()).toBeTrue();
      expect(el().textContent).toContain('Nenhuma partida com os filtros atuais');
    });
  });

  describe('Sem Spoilers', () => {
    it('mostra o placar e marca o vencedor quando está desligado', async () => {
      await build('results');

      const vencedores = el().querySelectorAll('.match__won');

      // Duas partidas encerradas no fixture, um vencedor em cada — e dois
      // números por partida. `.match__score` é a caixa, que existe sempre;
      // quem some com Sem Spoilers são os números dentro dela.
      expect(vencedores.length).toBe(2);
      expect(el().querySelectorAll('.match__points').length).toBe(4);
    });

    it('não renderiza o placar — não apenas o esconde', async () => {
      await build('results');

      shell.toggleSpoilerFree();
      fixture.detectChanges();

      // O ponto do modo: um `display: none` deixaria o número no DOM, ao
      // alcance do inspetor, do copiar-e-colar e do leitor de tela.
      expect(el().querySelectorAll('.match__points').length).toBe(0);
      expect(el().querySelectorAll('.match__hidden').length).toBe(2);
    });

    it('não deixa a classe de vencedor entregar o resultado pela cor', async () => {
      await build('results');

      shell.toggleSpoilerFree();
      fixture.detectChanges();

      expect(html()).not.toContain('match__won');
      expect(html()).not.toContain('match__lost');
    });

    it('mantém o contador das partidas futuras, que não é spoiler', async () => {
      const component = await build('upcoming');

      shell.toggleSpoilerFree();
      fixture.detectChanges();

      expect(el().querySelectorAll('app-countdown').length).toBe(component.matches().length);
    });

    it('não é desligado por "Limpar filtros"', async () => {
      await build('results');

      shell.toggleSpoilerFree();
      shell.clearFilters();
      fixture.detectChanges();

      // Limpar filtros revelando placar seria o dano que o modo evita,
      // disparado por um botão que promete outra coisa.
      expect(shell.spoilerFree()).toBeTrue();
      expect(el().querySelectorAll('.match__points').length).toBe(0);
    });
  });

  describe('accordion', () => {
    it('mostra o countdown apenas nas partidas futuras', async () => {
      const component = await build('upcoming');

      expect(el().querySelectorAll('app-countdown').length).toBe(component.matches().length);
    });

    it('nasce fechado', async () => {
      const component = await build('all');

      expect(component.expandedId()).toBeNull();
      expect(el().querySelectorAll('app-match-roster').length).toBe(0);
    });

    it('expande inline no clique, com retratos, K/D, ACS e o link do Match Center', async () => {
      // Pelo DOM, e não pelo `toggle()` do componente: é o caminho que o
      // leitor usa, e é ele que precisa provar que a partida abre **dentro**
      // da lista em vez de navegar para outra tela.
      await build('all');

      const summary = el().querySelector<HTMLButtonElement>('.match__summary')!;

      summary.click();
      fixture.detectChanges();

      const card = el().querySelector('app-match-card')!;

      expect(summary.getAttribute('aria-expanded')).toBe('true');
      expect(card.querySelector('.match__panel')).toBeTruthy();
      expect(card.querySelectorAll('app-match-roster').length).toBe(2);

      // Cinco retratos de agente por lado.
      expect(card.querySelectorAll('.roster__player val-avatar').length).toBe(10);

      // Destaques: os três maiores ACS da partida, dos dois times juntos.
      const destaques = Array.from(card.querySelectorAll('.match__highlight'));

      expect(destaques.length).toBe(3);
      expect(destaques[0].textContent).toContain('K/D');
      expect(destaques[0].textContent).toContain('ACS');

      // O CTA cheio é o do Match Center; o de contorno é o do torneio.
      expect(card.querySelector('.match__cta:not(.match__cta--ghost)')?.textContent)
        .toContain('Abrir Match Center completo');
    });

    it('troca a composição ao trocar de mapa', async () => {
      // Agente é escolha **por mapa**: a mesma pessoa joga de Jett num e de
      // Raze no outro, e uma tira por série mostraria o agente errado em
      // metade dos mapas.
      await build('results');

      el().querySelector<HTMLButtonElement>('.match__summary')!.click();
      fixture.detectChanges();

      const agents = () => Array.from(el().querySelectorAll('.roster__agent'))
        .map((cell) => cell.textContent?.trim())
        .join('|');

      const maps = Array.from(el().querySelectorAll<HTMLButtonElement>('.match__map'));

      expect(maps.length).toBeGreaterThan(1);

      const noSegundoMapa = agents();

      maps[0].click();
      fixture.detectChanges();

      expect(agents()).not.toBe(noSegundoMapa);
    });

    it('abre as duas composições no card clicado', async () => {
      const component = await build('all');

      component.toggle(MATCHES[0].id);
      fixture.detectChanges();

      expect(el().querySelectorAll('app-match-roster').length).toBe(2);
    });

    it('mantém só um aberto por vez', async () => {
      const component = await build('all');

      component.toggle(MATCHES[0].id);
      component.toggle(MATCHES[1].id);
      fixture.detectChanges();

      expect(component.expandedId()).toBe(MATCHES[1].id);
      expect(el().querySelectorAll('app-match-roster').length).toBe(2);
    });

    it('fecha ao clicar de novo no mesmo card', async () => {
      const component = await build('all');

      component.toggle(MATCHES[0].id);
      component.toggle(MATCHES[0].id);
      fixture.detectChanges();

      expect(component.expandedId()).toBeNull();
      expect(el().querySelectorAll('app-match-roster').length).toBe(0);
    });
  });
});
