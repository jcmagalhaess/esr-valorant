import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, ParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

import { CatalogService } from '../../../../core/data/catalog.service';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { parseLocalizedNumber } from '../../../../shared/testing/parse-number';
import { CompareComponent } from './compare.component';

describe('CompareComponent', () => {
  let fixture: ComponentFixture<CompareComponent>;
  let component: CompareComponent;
  let catalog: CatalogService;
  let shell: ShellStateService;
  let params: BehaviorSubject<ParamMap>;

  const build = async (query: Record<string, string> = {}) => {
    params = new BehaviorSubject(convertToParamMap(query));

    await TestBed.configureTestingModule({
      imports: [CompareComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: params,
            snapshot: { queryParamMap: convertToParamMap(query) },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CompareComponent);
    component = fixture.componentInstance;
    catalog = TestBed.inject(CatalogService);
    shell = TestBed.inject(ShellStateService);
    fixture.detectChanges();

    return component;
  };

  const el = () => fixture.nativeElement as HTMLElement;
  const columns = () => Array.from(el().querySelectorAll('.compare__line'));
  const selects = () => Array.from(el().querySelectorAll<HTMLSelectElement>('.compare__select'));

  afterEach(() => TestBed.resetTestingModule());

  describe('sem parâmetro nenhum', () => {
    it('abre com as duas lines carregadas, e não no estado vazio', async () => {
      // A regressão: a tela abria dizendo "Nenhuma line carregada" e exigia
      // que o visitante descobrisse sozinho o caminho pelo perfil de time.
      await build();

      expect(component.empty()).toBeFalse();
      expect(component.lineA()).not.toBeNull();
      expect(component.lineB()).not.toBeNull();
      expect(el().textContent).not.toContain('Nenhuma line carregada');
    });

    it('compara dois recortes do mesmo time, e não a mesma line duas vezes', async () => {
      const compare = await build();

      expect(compare.lineA()!.team.id).toBe(compare.lineB()!.team.id);
      expect(compare.lineA()!.split.id).not.toBe(compare.lineB()!.split.id);
    });

    it('desenha os dois seletores em cada coluna', async () => {
      await build();

      expect(columns().length).toBe(2);

      for (const column of columns()) {
        expect(column.querySelectorAll('.compare__select').length).toBe(2);
      }
    });

    it('lista o elenco inteiro das duas lines', async () => {
      const compare = await build();

      for (const line of [compare.lineA()!, compare.lineB()!]) {
        expect(line.split.roster.length).toBe(5);
      }

      // Cinco jogadores por coluna, mais a linha de cabeçalho de cada uma.
      expect(el().querySelectorAll('.compare__slot').length).toBe(12);
    });

    it('mostra as quatro barras comparativas', async () => {
      const compare = await build();

      expect(compare.bars().map((bar) => bar.label)).toEqual([
        'Win Rate',
        'Rating 2.1',
        'ACS médio',
        'K/D médio',
      ]);

      expect(el().querySelectorAll('.compare__metric').length).toBe(4);
    });

    it('marca o lado melhor em cada barra, e empate não marca ninguém', async () => {
      const compare = await build();

      for (const bar of compare.bars()) {
        // Os valores da barra já vêm formatados no idioma; `Number('1,25')`
        // devolveria `NaN` dos dois lados, e `NaN > NaN` é `false` — o teste
        // passaria a exigir que o lado perdedor fosse o marcado.
        const a = parseLocalizedNumber(bar.valueA);
        const b = parseLocalizedNumber(bar.valueB);

        if (a === b) {
          expect(bar.better).withContext(bar.label).toBeNull();
          continue;
        }

        expect(bar.better).withContext(bar.label).toBe(a > b ? 'a' : 'b');
      }
    });

    it('mantém a barra dentro do trilho mesmo com valor fora da faixa', async () => {
      const compare = await build();

      for (const bar of compare.bars()) {
        expect(bar.fillA).toBeGreaterThanOrEqual(0);
        expect(bar.fillA).toBeLessThanOrEqual(100);
        expect(bar.fillB).toBeGreaterThanOrEqual(0);
        expect(bar.fillB).toBeLessThanOrEqual(100);
      }
    });
  });

  describe('vindo do botão "Comparar lines"', () => {
    it('pré-preenche a Line A com o time e o split pedidos', async () => {
      // O `catalog` só existe depois do `build`, que é quem monta o TestBed.
      // Lê-lo antes funcionava por acidente — o valor sobrava da montagem do
      // teste anterior —, e falhava quando o Jasmine sorteava este primeiro.
      await build();

      const team = catalog.team('leviatan')!;
      const split = team.splits[1];

      TestBed.resetTestingModule();

      const compare = await build({ teams: team.id, split: split.id });

      expect(compare.lineA()!.team.id).toBe('leviatan');
      expect(compare.lineA()!.split.id).toBe(split.id);

      // A segunda coluna é o outro recorte do mesmo time: quem abriu o perfil
      // da LEVIATÁN quer a LEVIATÁN de antes, não um time sorteado.
      expect(compare.lineB()!.team.id).toBe('leviatan');
      expect(compare.lineB()!.split.id).not.toBe(split.id);
    });

    it('aceita as duas colunas pela URL', async () => {
      const compare = await build({ teams: 'leviatan,sentinels' });

      expect(compare.lineA()!.team.id).toBe('leviatan');
      expect(compare.lineB()!.team.id).toBe('sentinels');
    });

    it('degrada para a line padrão quando o id não existe', async () => {
      // Link velho ou URL digitada à mão não derruba a tela — mesma política
      // do `:filter` desconhecido.
      const compare = await build({ teams: '../../etc/passwd' });

      expect(compare.empty()).toBeFalse();
      expect(compare.lineA()).not.toBeNull();
    });

    it('não monta coluna para split que não existe', async () => {
      const compare = await build({ teams: 'leviatan', split: 'ano-que-nao-houve' });

      // Cai no recorte mais recente em vez de abrir sem elenco.
      expect(compare.lineA()!.split.id).toBe(catalog.team('leviatan')!.splits[0].id);
    });
  });

  describe('seletores', () => {
    it('troca o time de uma coluna só', async () => {
      const compare = await build();
      const [teamSelect] = selects();

      teamSelect.value = 'leviatan';
      teamSelect.dispatchEvent(new Event('change'));
      fixture.detectChanges();

      expect(compare.lineA()!.team.id).toBe('leviatan');
      expect(compare.lineB()!.team.id).not.toBe('leviatan');
    });

    it('volta para o recorte mais recente ao trocar de time', async () => {
      const compare = await build();

      compare.setSplit('a', catalog.team('loud-gc')!.splits[1].id);
      compare.setTeam('a', 'leviatan');

      expect(compare.lineA()!.split.id).toBe(catalog.team('leviatan')!.splits[0].id);
    });

    it('ignora time e split fora do catálogo', async () => {
      const compare = await build();
      const before = compare.lineA()!;

      compare.setTeam('a', '__proto__');
      compare.setSplit('a', '__proto__');

      expect(compare.lineA()!.team.id).toBe(before.team.id);
      expect(compare.lineA()!.split.id).toBe(before.split.id);
    });

    it('abre o perfil do time pelo cabeçalho da coluna', async () => {
      const compare = await build();

      compare.openTeam('leviatan');

      expect(shell.openProfile()).toEqual({ kind: 'team', id: 'leviatan', splitId: null });
    });
  });

  describe('médias', () => {
    it('usa os números do próprio recorte, e não os do time hoje', async () => {
      const compare = await build();
      const a = compare.lineA()!;
      const b = compare.lineB()!;

      // Mesmo time, recortes diferentes: se as médias fossem iguais, o
      // dropdown de Ano / Split estaria trocando só o rótulo.
      expect(a.averages.acs).not.toBe(b.averages.acs);
    });

    it('fecha com a média do elenco que a coluna mostra', async () => {
      const compare = await build();
      const line = compare.lineA()!;
      const acs = Math.round(
        line.split.roster.reduce((sum, slot) => sum + slot.acs, 0) / line.split.roster.length
      );

      expect(line.averages.acs).toBe(acs);
      expect(line.averages.winRate).toBe(line.split.winRate);
    });
  });
});
