import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CatalogService } from '../../../../core/data/catalog.service';
import { ShellStateService } from '../../../../core/state/shell-state.service';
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

  /** O conteúdo de uma coluna de número, por posição na linha. */
  function coluna(indice: number): number[] {
    return linhas().map((linha) =>
      Number(linha.querySelectorAll('.stats__num')[indice].textContent!.replace('%', ''))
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
