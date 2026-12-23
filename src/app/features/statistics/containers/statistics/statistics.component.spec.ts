import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CatalogService } from '../../../../core/data/catalog.service';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { IRankedPlayer } from '../../../../shared/models/player.model';
import { parseLocalizedNumber } from '../../../../shared/testing/parse-number';
import { StatisticsComponent } from './statistics.component';

describe('StatisticsComponent', () => {
  let fixture: ComponentFixture<StatisticsComponent>;
  let el: HTMLElement;
  let shell: ShellStateService;
  let catalog: CatalogService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [StatisticsComponent] }).compileComponents();

    shell = TestBed.inject(ShellStateService);
    catalog = TestBed.inject(CatalogService);
    shell.clearFilters();
    shell.closeProfiles();

    fixture = TestBed.createComponent(StatisticsComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  function linhas(): HTMLTableRowElement[] {
    return Array.from(el.querySelectorAll('.stats__row'));
  }

  /**
   * O conteúdo de uma coluna de número, por posição na linha.
   *
   * `parseLocalizedNumber` e não `Number`: a célula já saiu formatada no
   * idioma, e em `pt-BR` o decimal é vírgula. `Number('1,25')` é `NaN`, e
   * `NaN` não reprova uma comparação de ordem — ela só para de afirmar
   * qualquer coisa.
   */
  function coluna(indice: number): number[] {
    return linhas().map((linha) =>
      parseLocalizedNumber(linha.querySelectorAll('.stats__num')[indice].textContent!)
    );
  }

  function ordenarPor(rotulo: string): void {
    const botao = Array.from(el.querySelectorAll<HTMLButtonElement>('.stats__sort')).find(
      (candidato) => candidato.textContent?.includes(rotulo)
    );

    expect(botao).withContext(`coluna ${ rotulo } não encontrada`).toBeTruthy();

    botao!.click();
    fixture.detectChanges();
  }

  it('abre com a tabela cheia, e não com uma tela vazia', () => {
    expect(linhas().length).toBeGreaterThan(0);
  });

  it('abre ordenada por rating, do melhor para o pior', () => {
    const ratings = coluna(0);

    expect(ratings.length).toBeGreaterThan(1);
    for (let i = 1; i < ratings.length; i += 1) {
      expect(ratings[i]).toBeLessThanOrEqual(ratings[i - 1]);
    }
  });

  it('clicar numa coluna numérica ordena por ela; clicar de novo inverte', () => {
    ordenarPor('ACS');

    const desc = coluna(1);

    for (let i = 1; i < desc.length; i += 1) {
      expect(desc[i]).withContext('ACS fora de ordem decrescente').toBeLessThanOrEqual(desc[i - 1]);
    }

    ordenarPor('ACS');

    const asc = coluna(1);

    for (let i = 1; i < asc.length; i += 1) {
      expect(asc[i]).withContext('ACS fora de ordem crescente').toBeGreaterThanOrEqual(asc[i - 1]);
    }
  });

  it('a ordenação acontece sobre a lista inteira, e não sobre o topo já cortado', () => {
    // "ADR crescente" sobre um top N por rating não é o menor ADR da liga, é o
    // menor ADR entre os melhores — que não é o que a coluna promete.
    ordenarPor('ADR');
    ordenarPor('ADR');

    const menorDaTela = coluna(3)[0];
    const menorDeTodos = Math.min(...catalog.playerStats().map((player) => player.adr));

    expect(menorDaTela).toBe(menorDeTodos);
  });

  it('o estado da ordenação é anunciado por `aria-sort`, e não só pela setinha', () => {
    ordenarPor('K/D');

    const ordenadas = Array.from(el.querySelectorAll('th[aria-sort]')).filter(
      (th) => th.getAttribute('aria-sort') !== 'none'
    );

    expect(ordenadas.length).toBe(1);
    expect(ordenadas[0].textContent).toContain('K/D');
    expect(ordenadas[0].getAttribute('aria-sort')).toBe('descending');
  });

  it('responde à busca do shell na hora, por nick e por time', () => {
    const total = linhas().length;

    shell.setSearchQuery('aspas');
    fixture.detectChanges();

    expect(linhas().length).toBe(1);
    expect(linhas()[0].textContent).toContain('aspas');

    shell.setSearchQuery('LEVIATÁN');
    fixture.detectChanges();

    expect(linhas().length).toBeGreaterThan(1);
    expect(linhas().length).toBeLessThan(total);
  });

  it('responde ao filtro de região do shell, que recorta por **clube**', () => {
    const total = linhas().length;

    shell.setRegion('emea');
    fixture.detectChanges();

    const recortadas = linhas();

    expect(recortadas.length).toBeGreaterThan(0);
    expect(recortadas.length).toBeLessThan(total);

    // Os times de EMEA no fixture são FNATIC e Team Heretics.
    for (const linha of recortadas) {
      expect(['FNC', 'TH'])
        .withContext('time fora de EMEA passou pelo filtro')
        .toContain(linha.querySelector('.stats__team-name')!.textContent!.trim());
    }
  });

  it('a coluna mostra nacionalidade, e não a região do clube', () => {
    // Região é do clube: um brasileiro que assina com a FNATIC passaria a ser
    // "EMEA" nesta coluna sem deixar de ser brasileiro, e o valor mudaria
    // sozinho na primeira janela de transferências.
    const cabecalhos = Array.from(el.querySelectorAll('.stats__sort')).map(
      (botao) => botao.textContent!.trim().replace(/[▲▼]\s*$/, '').trim()
    );

    expect(cabecalhos).toContain('País');
    expect(cabecalhos).not.toContain('Região');
  });

  it('o país do jogador não acompanha a região do clube dele', () => {
    // `Sacy` é brasileiro jogando nos Sentinels, que competem em Americas;
    // `johnqt` é marroquino no mesmo time. Se a coluna estivesse lendo a região
    // do clube, os dois diriam a mesma coisa.
    shell.setSearchQuery('Sentinels');
    fixture.detectChanges();

    const porNick = new Map(
      linhas().map((linha) => [
        linha.querySelector('.stats__nickname')!.textContent!.trim(),
        linha.querySelector('.stats__country')!.textContent!.trim(),
      ])
    );

    expect(porNick.get('Sacy')).toBe('Brasil');
    expect(porNick.get('johnqt')).toBe('Marrocos');
    expect(porNick.get('TenZ')).toBe('Canadá');
  });

  it('nacionalidade desconhecida vira travessão, e não célula em branco', () => {
    // Célula vazia numa tabela lê como erro de render; o travessão diz "não
    // sabemos", que é o que é.
    expect(linhas().length).toBeGreaterThan(10);

    for (const linha of linhas()) {
      expect(linha.querySelector('.stats__country')!.textContent!.trim())
        .withContext('célula de país vazia')
        .not.toBe('');
    }
  });

  it('filtro que zera a tabela mostra o vazio certo', () => {
    shell.setSearchQuery('zzzzz-nao-existe');
    fixture.detectChanges();

    expect(linhas().length).toBe(0);
    expect(el.querySelector('.stats__empty')?.textContent).toContain('filtros atuais');
  });

  it('clicar no jogador abre o perfil dele', () => {
    el.querySelector<HTMLButtonElement>('.stats__player')!.click();

    expect(shell.openProfile()).toEqual(jasmine.objectContaining({ kind: 'player' }));
  });

  it('clicar no time abre o perfil do time', () => {
    el.querySelector<HTMLButtonElement>('.stats__team')!.click();

    expect(shell.openProfile()).toEqual(jasmine.objectContaining({ kind: 'team' }));
  });

  it('os números são os mesmos que o perfil do jogador abre', () => {
    // A lista é única: a tabela, o Weekly Ranking e o modal leem a mesma
    // origem pela mesma porta. Divergir aqui foi o bug que `players.registry`
    // existe para fechar.
    const naTabela = catalog.playerStats().find((player) => player.id === 'aspas')!;
    const noPerfil = catalog.player('aspas')!;

    expect(naTabela.rating).toBe(noPerfil.stats.rating);
    expect(naTabela.adr).toBe(noPerfil.stats.adr);
    expect(naTabela.kast).toBe(noPerfil.stats.kast);
  });

  it('não usa .container, que colidiria com o Bootstrap global do Host', () => {
    expect(el.querySelector('.container')).toBeNull();
  });
});

/**
 * A tabela com a origem mandando menos do que ela espera.
 *
 * `TestBed` próprio porque o catálogo precisa ser o dublê desde a construção do
 * componente: `_players` é lido no inicializador do campo. Mesma razão do
 * `EventsComponent — calendário corrompido`.
 *
 * Hoje o dado vem de fixture e nada disto acontece. **Quando vier da API, vai
 * acontecer**: jogador recém-anunciado sem clube, nacionalidade não publicada,
 * e a lista que chega com um registro quebrado no meio de sessenta bons. A
 * tela precisa degradar, e não sumir nem mentir.
 */
describe('StatisticsComponent — payload degradado', () => {
  const linha = (over: Partial<IRankedPlayer>): IRankedPlayer => ({
    id: 'aspas',
    rank: 1,
    nickname: 'aspas',
    agent: 'Raze',
    agentAvatar: 'raze',
    team: 'LEV',
    teamId: 'leviatan',
    teamName: 'LEVIATÁN',
    teamLogo: 'leviatan',
    region: 'americas',
    country: 'Brasil',
    rating: 1.31,
    acs: 265,
    kd: 1.28,
    adr: 168,
    kast: 74,
    hs: 28,
    ...over,
  });

  async function build(players: IRankedPlayer[]): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [StatisticsComponent],
      providers: [{ provide: CatalogService, useValue: { playerStats: () => players } }],
    }).compileComponents();

    TestBed.inject(ShellStateService).clearFilters();

    const fixture = TestBed.createComponent(StatisticsComponent);

    fixture.detectChanges();

    return fixture.nativeElement;
  }

  it('lista vazia **sem filtro** não diz que os filtros zeraram a tabela', async () => {
    // Os dois vazios respondem a perguntas diferentes: "ainda não há número" e
    // "você cortou a lista". Trocá-los manda a pessoa mexer em filtro que não
    // está ligado. O spec principal só cobria o segundo.
    const el = await build([]);

    expect(el.querySelectorAll('.stats__row').length).toBe(0);
    expect(el.querySelector('.stats__empty')?.textContent).toContain('Nenhuma estatística');
    expect(el.querySelector('.stats__empty')?.textContent).not.toContain('filtros');
    // E não desenha o cabeçalho de uma tabela que não tem linha.
    expect(el.querySelector('.stats__table')).toBeNull();
  });

  it('jogador sem clube mostra o nome e **não** finge ser clicável', async () => {
    // Oferecer o clique e não ir a lugar nenhum é pior do que não oferecer.
    const el = await build([linha({ teamId: '' })]);

    expect(el.querySelector('.stats__team--static')).toBeTruthy();
    expect(el.querySelector('button.stats__team')).toBeNull();
    expect(el.querySelector('.stats__team-name')?.textContent?.trim()).toBe('LEV');
  });

  it('nacionalidade ausente vira travessão, e não célula em branco', async () => {
    const el = await build([linha({ country: '' })]);

    expect(el.querySelector('.stats__country')?.textContent?.trim()).toBe('—');
  });

  it('um registro quebrado no meio da lista não derruba os bons', async () => {
    // O modo de falhar que importa: a API manda sessenta jogadores e um deles
    // vem sem time, sem país e com nome vazio. A tabela continua com as três
    // linhas.
    const el = await build([
      linha({ id: 'a', nickname: 'aspas' }),
      linha({ id: 'quebrado', nickname: '', teamId: '', teamName: '', teamLogo: '', country: '' }),
      linha({ id: 'c', nickname: 'TenZ', rating: 1.2 }),
    ]);

    expect(el.querySelectorAll('.stats__row').length).toBe(3);
    expect(el.textContent).toContain('aspas');
    expect(el.textContent).toContain('TenZ');
    // A linha ruim ainda ocupa uma posição numerada: some-la mudaria o `#` de
    // todas as outras sem explicação.
    expect(
      Array.from(el.querySelectorAll('.stats__pos'))
        .map((cell) => cell.textContent?.trim())
        .filter((text) => text !== '#')
    ).toEqual(['1', '2', '3']);
  });

  it('logo de time com nome inseguro não vira `src`: cai nas iniciais', async () => {
    // `teamLogo` recusa o que não casa com `^[a-z0-9][a-z0-9-]*$` e devolve
    // string vazia — é por construção, e não por lista de bloqueio.
    const el = await build([linha({ teamLogo: '../../../etc/passwd' })]);

    expect(el.querySelector('.stats__team img')).toBeNull();
    expect(el.querySelector('.stats__team .avatar__initials')).toBeTruthy();
  });
});
