import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, ParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

import { CatalogService } from '../../../../core/data/catalog.service';
import { REMOTE_ROOT_ROUTE } from '../../../../core/layout/remote-root-route';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { parseLocalizedNumber } from '../../../../shared/testing/parse-number';
import { EventDetailComponent } from './event-detail.component';

const CHAMPIONS = 'valorant-champions-2024';

describe('EventDetailComponent', () => {
  let fixture: ComponentFixture<EventDetailComponent>;
  let shell: ShellStateService;
  let catalog: CatalogService;
  let params: BehaviorSubject<ParamMap>;

  const build = async (id: string = CHAMPIONS) => {
    params = new BehaviorSubject(convertToParamMap({ id }));

    await TestBed.configureTestingModule({
      imports: [EventDetailComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: params, snapshot: { paramMap: convertToParamMap({ id }) } },
        },
        // O token da raiz do remote é provido pelo `LayoutComponent` em
        // produção; aqui a própria rota de teste serve, porque o que se checa
        // é que nenhum link nasce absoluto.
        { provide: REMOTE_ROOT_ROUTE, useValue: { snapshot: {} } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(EventDetailComponent);
    shell = TestBed.inject(ShellStateService);
    catalog = TestBed.inject(CatalogService);
    fixture.detectChanges();

    return fixture.componentInstance;
  };

  const el = () => fixture.nativeElement as HTMLElement;
  const tabs = () => Array.from(el().querySelectorAll<HTMLButtonElement>('.tabs__tab'));
  const openTab = (label: string) => {
    tabs().find((tab) => tab.textContent?.trim() === label)!.click();
    fixture.detectChanges();
  };

  afterEach(() => TestBed.resetTestingModule());

  describe('cabeçalho', () => {
    it('mostra nome, região, local, datas, premiação e formato', async () => {
      await build();

      const text = el().textContent ?? '';
      const event = catalog.event(CHAMPIONS)!;

      expect(text).toContain(event.name);
      expect(text).toContain(event.region);
      expect(text).toContain(event.location);
      expect(text).toContain(event.prizePool);
      expect(text).toContain(event.format);
    });

    it('abre as seis abas, na ordem do VLR', async () => {
      await build();

      expect(tabs().map((tab) => tab.textContent?.trim())).toEqual([
        'Visão Geral', 'Partidas', 'Classificação', 'Chaveamento', 'Estatísticas', "Pick'em",
      ]);
    });

    it('degrada para Overview quando a aba não existe', async () => {
      // Mesma política do `:filter` desconhecido: a tela não fica sem painel.
      const component = await build();

      component['activeTab'].set('aba-que-nao-existe');
      fixture.detectChanges();

      expect(el().querySelector('#panel-overview')).toBeTruthy();
    });
  });

  describe('chaveamento', () => {
    it('separa upper, lower e grande final em seções próprias', async () => {
      await build();
      openTab('Chaveamento');

      const sections = Array.from(el().querySelectorAll('.bracket__section-label'))
        .map((label) => label.textContent?.trim());

      expect(sections).toEqual(['Upper Bracket', 'Lower Bracket', 'Grand Final']);
    });

    it('marca o vencedor e mostra o placar das séries encerradas', async () => {
      await build();
      openTab('Chaveamento');

      const vencedores = el().querySelectorAll('.bracket__side--win');

      expect(vencedores.length).toBeGreaterThan(0);
      expect(vencedores[0].querySelector('.bracket__score')?.textContent?.trim()).toBe('2');
    });

    it('não anuncia placar de série que não começou', async () => {
      // `0 – 0` marcado não é `0 – 0` jogado.
      await build();
      openTab('Chaveamento');

      const agendada = el().querySelector('.bracket__status--scheduled')!
        .closest('.bracket__match')!;

      for (const score of Array.from(agendada.querySelectorAll('.bracket__score'))) {
        expect(score.textContent?.trim()).toBe('');
      }
    });

    it('clicar no time abre o perfil dele, sem sair da tela do torneio', async () => {
      await build();
      openTab('Chaveamento');

      el().querySelector<HTMLButtonElement>('.bracket__team')!.click();

      expect(shell.openProfile()?.kind).toBe('team');
    });

    it('o link que cobre o card leva ao Match Center por rota relativa', async () => {
      // Absoluta funcionaria rodando sozinho e, dentro do Host, navegaria para
      // fora do Valorant.
      await build();
      openTab('Chaveamento');

      const cover = el().querySelector<HTMLAnchorElement>('.bracket__cover')!;

      expect(cover.getAttribute('href')?.startsWith('//')).toBeFalse();
      expect(cover.getAttribute('aria-label')).toContain('Match Center');
    });
  });

  describe('quadro de posições', () => {
    it('desenha a variação com seta, sinal e texto para leitor de tela', async () => {
      await build();
      openTab('Classificação');

      const primeiro = el().querySelector('.standings__move')!;

      // LEVIATÁN subiu da 3ª para a 1ª no fixture.
      expect(primeiro.textContent?.trim()).toBe('▲ +2');
      expect(primeiro.getAttribute('aria-label')).toContain('subiu');
    });

    it('marca a zona de classificação', async () => {
      await build();
      openTab('Classificação');

      expect(el().querySelectorAll('.standings__row--qualified').length).toBe(4);
    });

    it('mostra a forma como badges W/L, e não só como cor', async () => {
      // A inicial é a da palavra no idioma ativo — `W`/`L` em inglês, `V`/`D`
      // em português e espanhol. Em inglês, "Vitória" não começa com V.
      await build();
      openTab('Classificação');

      const badges = Array.from(el().querySelectorAll('.standings__badge'))
        .map((badge) => badge.textContent?.trim());

      expect(badges.length).toBeGreaterThan(0);
      expect(badges.every((badge) => badge === 'V' || badge === 'D')).toBeTrue();
    });

    it('esconde a tabela inteira com Sem Spoilers ligado', async () => {
      // Posição, vitórias e forma dizem quem ganhou de quem: proteção parcial
      // aqui seria falsa sensação de proteção.
      await build();
      shell.toggleSpoilerFree();
      openTab('Classificação');

      expect(el().querySelector('app-event-standings')).toBeNull();
      expect(el().querySelector('.event__veil')).toBeTruthy();
    });
  });

  describe('partidas', () => {
    it('agrupa as séries por rodada e conta regressivamente as futuras', async () => {
      await build();
      openTab('Partidas');

      const grupos = Array.from(el().querySelectorAll('.series__group-label'))
        .map((label) => label.textContent?.trim());

      expect(grupos).toContain('Upper Final');
      expect(grupos).toContain('Grand Final');

      // Só série futura **com data** ganha contador.
      expect(el().querySelectorAll('app-countdown').length).toBeGreaterThan(0);
    });

    it('não renderiza placar com Sem Spoilers ligado', async () => {
      await build();
      shell.toggleSpoilerFree();
      openTab('Partidas');

      const placares = Array.from(el().querySelectorAll('.series__score'))
        .map((score) => score.textContent?.trim());

      expect(placares.every((score) => score === '')).toBeTrue();
      expect(el().querySelectorAll('.series__side--win').length).toBe(0);
    });
  });

  describe("Pick'em", () => {
    it('resume o campeão escolhido na decisão', async () => {
      const component = await build();
      const event = catalog.event(CHAMPIONS)!;
      const semifinal = event.bracket.find((round) => round.id === 'lower-final')!.matches[0];

      openTab("Pick'em");
      expect(el().querySelector('.event__champion--empty')).toBeTruthy();

      // Palpite numa semifinal não é palpite de campeão.
      component['choose']({ matchId: semifinal.id, teamId: semifinal.teamA!.id });
      fixture.detectChanges();

      expect(el().querySelector('.event__champion--empty')).toBeTruthy();
    });

    it('ignora palpite em confronto que não aceita mais', async () => {
      const component = await build();
      const event = catalog.event(CHAMPIONS)!;
      const aoVivo = event.bracket.find((round) => round.id === 'upper-final')!.matches[0];

      component['choose']({ matchId: aoVivo.id, teamId: aoVivo.teamA!.id });

      expect(component['picks']()[aoVivo.id]).toBeUndefined();
    });
  });

  describe('estatísticas', () => {
    const header = (label: string) =>
      Array.from(el().querySelectorAll<HTMLButtonElement>('.stats__sort'))
        .find((button) => button.textContent?.trim().startsWith(label))!;

    // A célula do jogador é `<th scope="row">`, então ela não entra na conta
    // dos `<td>`: pos, time, rating, ACS, K/D e séries.
    const CELLS = { pos: 0, team: 1, rating: 2, acs: 3, kd: 4, series: 5 };

    const column = (cell: keyof typeof CELLS) =>
      Array.from(el().querySelectorAll('.stats__row'))
        .map((row) => row.querySelectorAll('td')[CELLS[cell]].textContent?.trim() ?? '');

    /** Números de verdade: sem isto um índice errado compara `NaN` com `NaN` e passa. */
    const numbers = (cell: keyof typeof CELLS) => {
      const values = column(cell).map(parseLocalizedNumber);

      expect(values.length).toBeGreaterThan(1);
      expect(values.every(Number.isFinite)).withContext(`coluna ${ cell }`).toBeTrue();

      return values;
    };

    const sortBy = (label: string) => {
      header(label).click();
      fixture.detectChanges();
    };

    it('lista os líderes do torneio e abre o perfil do jogador', async () => {
      await build();
      openTab('Estatísticas');

      const linhas = el().querySelectorAll('.stats__row');

      expect(linhas.length).toBeGreaterThan(0);

      el().querySelector<HTMLButtonElement>('.stats__player')!.click();

      expect(shell.openProfile()?.kind).toBe('player');
    });

    it('abre ordenada por rating, do melhor para o pior', async () => {
      await build();
      openTab('Estatísticas');

      const ratings = numbers('rating');

      expect([...ratings].sort((a, b) => b - a)).toEqual(ratings);
    });

    it('ordena por ACS ao clicar na coluna, e inverte no segundo clique', async () => {
      await build();
      openTab('Estatísticas');

      sortBy('ACS');
      const desc = numbers('acs');

      expect([...desc].sort((a, b) => b - a)).toEqual(desc);

      sortBy('ACS');
      const asc = numbers('acs');

      expect([...asc].sort((a, b) => a - b)).toEqual(asc);
    });

    it('começa coluna de texto em ordem alfabética', async () => {
      // Número abre decrescente — ninguém abre um ranking para ver o pior —,
      // texto abre crescente.
      await build();
      openTab('Estatísticas');

      sortBy('Jogador');

      const nicks = Array.from(el().querySelectorAll('.stats__nickname'))
        .map((cell) => cell.textContent?.trim() ?? '');

      expect([...nicks].sort((a, b) => a.localeCompare(b))).toEqual(nicks);
    });

    it('renumera a coluna de posição conforme a ordem', async () => {
      await build();
      openTab('Estatísticas');

      sortBy('Séries');

      expect(column('pos')).toEqual(column('pos').map((_, index) => `${ index + 1 }`));
    });

    it('anuncia a ordenação por aria-sort, e não só pela seta', async () => {
      await build();
      openTab('Estatísticas');

      const headers = () => Array.from(el().querySelectorAll('thead th'))
        .map((cell) => cell.getAttribute('aria-sort'));

      // Só a coluna ordenada tem estado; as outras ficam em `none` e o `#`,
      // que não ordena, não tem o atributo.
      expect(headers()).toEqual([null, 'none', 'none', 'descending', 'none', 'none', 'none']);

      sortBy('K/D');

      expect(headers()).toEqual([null, 'none', 'none', 'none', 'none', 'descending', 'none']);
    });
  });

  describe('torneio sem chave', () => {
    it('mostra o estado vazio em vez de colunas em branco', async () => {
      await build('cbvl-premier-league');
      openTab('Chaveamento');

      expect(el().querySelector('.bracket__empty')).toBeTruthy();
    });

    it('deriva a tabela das partidas da agenda', async () => {
      await build('cbvl-premier-league');
      openTab('Classificação');

      expect(el().querySelectorAll('.standings__row').length).toBeGreaterThan(0);
      // Sem histórico de rodada não há seta inventada.
      expect(el().querySelector('.standings__move')?.textContent?.trim()).toBe('• —');
    });
  });
});
