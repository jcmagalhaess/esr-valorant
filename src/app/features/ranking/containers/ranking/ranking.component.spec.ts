import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CatalogService } from '../../../../core/data/catalog.service';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { IRosterSlot, ITeamRankingRow } from '../../../../shared/models/team.model';
import { RankingComponent } from './ranking.component';

describe('RankingComponent', () => {
  let component: RankingComponent;
  let fixture: ComponentFixture<RankingComponent>;
  let el: HTMLElement;
  let shell: ShellStateService;
  let catalog: CatalogService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RankingComponent] }).compileComponents();

    shell = TestBed.inject(ShellStateService);
    catalog = TestBed.inject(CatalogService);
    shell.clearFilters();
    shell.closeProfiles();

    fixture = TestBed.createComponent(RankingComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  function linhas(): HTMLElement[] {
    return Array.from(el.querySelectorAll('.ranking__row'));
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('abre com os times ranqueados, e não com uma tela vazia', () => {
    expect(linhas().length).toBeGreaterThan(1);
  });

  it('numera as posições em sequência, a partir de #1', () => {
    const posicoes = linhas().map((linha) => linha.querySelector('.ranking__rank')!.textContent!.trim());

    expect(posicoes[0]).toBe('#1');
    expect(posicoes).toEqual(posicoes.map((_, index) => `#${ index + 1 }`));
  });

  it('ordena por aproveitamento, que é a métrica que a linha mostra', () => {
    // Um ranking ordenado por uma métrica escondida é um ranking que parece
    // fora de ordem.
    const taxas = linhas().map((linha) =>
      Number(linha.querySelector('.ranking__metric-value')!.textContent!.replace('%', ''))
    );

    for (let i = 1; i < taxas.length; i += 1) {
      expect(taxas[i]).toBeLessThanOrEqual(taxas[i - 1]);
    }
  });

  it('a variação acompanha as duas posições: subir é diminuir o número', () => {
    const ranking = catalog.teamRanking();
    const subiu = ranking.find(
      (row) => row.previousPosition !== null && row.previousPosition > row.position
    );

    expect(subiu).withContext('o fixture precisa de um time que subiu').toBeTruthy();

    const linha = linhas()[subiu!.position - 1];
    const marca = linha.querySelector('.ranking__move')!;

    expect(marca.textContent).toContain('▲');
    expect(marca.classList).toContain('ranking__move--up');
    // `▲ 2` não é lido como "subiu duas posições" por leitor de tela nenhum.
    expect(marca.getAttribute('aria-label')).toContain('subiu');
  });

  it('toda linha traz sigla, região, elenco clicável e as duas métricas', () => {
    // Guarda contra laço vazio: com o seletor renomeado, o `for` abaixo não
    // itera e o teste passa dizendo o contrário do que mediu.
    expect(linhas().length).toBeGreaterThan(1);

    for (const linha of linhas()) {
      expect(linha.querySelector('.ranking__short')?.textContent?.trim()).toBeTruthy();
      expect(linha.querySelector('.ranking__region')?.textContent?.trim()).toBeTruthy();
      expect(linha.querySelectorAll('.ranking__chip').length).toBe(5);
      expect(linha.querySelectorAll('.ranking__metric-value').length).toBe(2);
    }
  });

  it('clicar no time abre o perfil dele', () => {
    el.querySelector<HTMLButtonElement>('.ranking__team')!.click();

    expect(shell.openProfile()).toEqual(jasmine.objectContaining({ kind: 'team' }));
  });

  it('abre o time no recorte que a linha mostrou, e não no mais recente por acaso', () => {
    // A linha anunciou um aproveitamento; o perfil tem que abrir mostrando
    // esse — senão os dois números se contradizem num clique.
    const esperado = catalog.teamRanking()[0];

    el.querySelector<HTMLButtonElement>('.ranking__team')!.click();

    expect(shell.openProfile()).toEqual({
      kind: 'team',
      id: esperado.team.id,
      splitId: esperado.splitId,
    });
  });

  it('clicar num jogador do elenco abre o perfil dele', () => {
    el.querySelector<HTMLButtonElement>('.ranking__chip')!.click();

    expect(shell.openProfile()).toEqual(jasmine.objectContaining({ kind: 'player' }));
  });

  it('responde à busca do shell, por time e por jogador', () => {
    const total = linhas().length;

    shell.setSearchQuery('LEVIATÁN');
    fixture.detectChanges();

    expect(linhas().length).toBe(1);

    // Procurar por `aspas` tem que achar o time dele: a mesma query funciona
    // na aba Statistics, e sumir aqui seria incoerente.
    shell.setSearchQuery('aspas');
    fixture.detectChanges();

    expect(linhas().length).toBe(1);
    expect(linhas().length).toBeLessThan(total);
  });

  it('responde ao filtro de região do shell', () => {
    const total = linhas().length;

    shell.setRegion('cn');
    fixture.detectChanges();

    expect(linhas().length).toBeGreaterThan(0);
    expect(linhas().length).toBeLessThan(total);
  });

  it('filtro que zera a lista mostra o vazio certo', () => {
    shell.setSearchQuery('zzzzz-nao-existe');
    fixture.detectChanges();

    expect(linhas().length).toBe(0);
    expect(el.querySelector('.ranking__empty')?.textContent).toContain('filtros atuais');
  });

  it('não usa .container, que colidiria com o Bootstrap global do Host', () => {
    expect(el.querySelector('.container')).toBeNull();
  });
});

/**
 * O ranking com a origem mandando menos do que ele espera.
 *
 * `TestBed` próprio porque `_teams` é lido no inicializador do campo. O que se
 * guarda aqui é o que vai acontecer quando o dado vier da API: time recém
 * promovido sem posição anterior, elenco ainda não anunciado, lista vazia na
 * virada de temporada.
 */
describe('RankingComponent — payload degradado', () => {
  const slot = (nickname: string): IRosterSlot => ({
    playerId: nickname.toLowerCase(),
    nickname,
    agent: 'Raze',
    agentAvatar: 'raze',
    role: 'Duelista',
    rating: 1.2,
    acs: 240,
    kd: 1.1,
  });

  const row = (over: Partial<ITeamRankingRow>): ITeamRankingRow => ({
    team: { id: 'leviatan', name: 'LEVIATÁN', logo: 'leviatan' },
    short: 'LEV',
    position: 1,
    previousPosition: 2,
    region: 'americas',
    winRate: 71,
    rating: 1.14,
    splitId: '2026-s1',
    roster: [slot('aspas'), slot('Less')],
    ...over,
  });

  async function build(teams: ITeamRankingRow[]): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [RankingComponent],
      providers: [{ provide: CatalogService, useValue: { teamRanking: () => teams } }],
    }).compileComponents();

    TestBed.inject(ShellStateService).clearFilters();

    const fixture = TestBed.createComponent(RankingComponent);

    fixture.detectChanges();

    return fixture.nativeElement;
  }

  it('lista vazia **sem filtro** não culpa os filtros', async () => {
    const el = await build([]);

    expect(el.querySelector('.ranking__empty')?.textContent).toContain('Nenhum time ranqueado');
    expect(el.querySelector('.ranking__empty')?.textContent).not.toContain('filtros');
  });

  it('time sem recorte anterior é "novo", e não "manteve a posição"', async () => {
    // `null` e `0` querem dizer coisas diferentes: tratar ausência como "sem
    // variação" afirma que o time estava na mesma posição antes, o que é uma
    // invenção sobre um recorte que não existiu.
    const el = await build([row({ previousPosition: null })]);
    const marca = el.querySelector('.ranking__move')!;

    expect(marca.classList).toContain('ranking__move--new');
    expect(marca.getAttribute('aria-label')).toBe('sem recorte anterior');
    // E não desenha seta: não há para onde apontar.
    expect(marca.textContent?.trim()).toBe('•');
  });

  it('elenco não anunciado desenha a linha sem a tira, e não uma linha quebrada', async () => {
    // O spec principal afirma `toBe(5)` em toda linha, o que é verdade no
    // fixture e deixa de ser na primeira pré-temporada.
    const el = await build([row({ roster: [] })]);

    expect(el.querySelectorAll('.ranking__row').length).toBe(1);
    expect(el.querySelectorAll('.ranking__chip').length).toBe(0);
    // O time continua clicável: é a informação que existe.
    expect(el.querySelector('button.ranking__team')).toBeTruthy();
    expect(el.querySelectorAll('.ranking__metric-value').length).toBe(2);
  });

  it('time sem `splitId` abre o perfil no recorte mais recente, e não num vazio', async () => {
    // `''` não é um split: mandá-lo adiante faria `resolveSplit` procurar um id
    // que não existe. O componente converte para `null`, que é "o mais
    // recente" — o padrão certo quando a origem não diz qual.
    const el = await build([row({ splitId: '' })]);
    const shell = TestBed.inject(ShellStateService);

    shell.closeProfiles();
    el.querySelector<HTMLButtonElement>('.ranking__team')!.click();

    expect(shell.openProfile()).toEqual({ kind: 'team', id: 'leviatan', splitId: null });
  });

  it('uma linha quebrada no meio não derruba as outras', async () => {
    const el = await build([
      row({ team: { id: 'leviatan', name: 'LEVIATÁN', logo: 'leviatan' }, position: 1 }),
      row({
        team: { id: '', name: '', logo: '../../etc/passwd' },
        short: '',
        position: 2,
        roster: [],
        previousPosition: null,
      }),
      row({ team: { id: 'sentinels', name: 'Sentinels', logo: 'sentinels' }, position: 3 }),
    ]);

    expect(el.querySelectorAll('.ranking__row').length).toBe(3);
    expect(el.textContent).toContain('LEVIATÁN');
    expect(el.textContent).toContain('Sentinels');
    // Logo com nome inseguro não vira `src`.
    expect(el.querySelectorAll('.ranking__team img').length).toBe(2);
  });
});
