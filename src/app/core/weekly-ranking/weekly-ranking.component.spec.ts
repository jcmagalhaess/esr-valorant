import { ComponentFixture, TestBed } from '@angular/core/testing';
import { formatDecimal } from '../../shared/utils/format-number';
import { CatalogService } from '../data/catalog.service';
import { DEFAULT_LOCALE, INTL_LOCALES } from '../i18n/locale';
import { ShellStateService } from '../state/shell-state.service';
import { WeeklyRankingComponent } from './weekly-ranking.component';

describe('WeeklyRankingComponent', () => {
  let fixture: ComponentFixture<WeeklyRankingComponent>;
  let shell: ShellStateService;
  let catalog: CatalogService;
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WeeklyRankingComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(WeeklyRankingComponent);
    shell = TestBed.inject(ShellStateService);
    catalog = TestBed.inject(CatalogService);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('destaca o #1 em card próprio e deixa do #2 ao #5 na lista compacta', () => {
    expect(el.querySelector('.ranking__hero')).toBeTruthy();
    expect(el.querySelectorAll('.ranking__row').length).toBe(4);
  });

  it('mostra rating e ACS do #1', () => {
    const hero = el.querySelector('.ranking__hero')?.textContent ?? '';
    const [top] = catalog.ranking();

    expect(hero).toContain(top.nickname);
    // `toFixed(2)` escreve ponto nos três idiomas; a tela escreve o separador
    // do idioma ativo, e em `pt-BR` é vírgula. Comparar com o mesmo formatador
    // que a tela usa é o que mantém este teste válido em qualquer padrão.
    expect(hero).toContain(formatDecimal(top.rating, INTL_LOCALES[DEFAULT_LOCALE]));
    expect(hero).toContain(`${ top.acs }`);
  });

  it('mostra o mesmo rating que o perfil do jogador abre', () => {
    // A regressão que este teste guarda: ranking e perfil liam listas
    // diferentes, e `aspas` aparecia com 1.31 aqui e 1.21 no modal. Clicar na
    // linha e ver outro número é a tela se contradizendo na frente do leitor.
    for (const player of catalog.ranking()) {
      const detail = catalog.player(player.id);

      expect(detail).withContext(`${ player.nickname } não abre perfil`).not.toBeNull();
      expect(detail!.stats.rating).withContext(player.nickname).toBe(player.rating);
      expect(detail!.nickname).toBe(player.nickname);
      expect(detail!.agent).toBe(player.agent);
    }
  });

  it('ordena do melhor rating para o pior, sem buraco no rank', () => {
    const ranking = catalog.ranking();

    expect(ranking.map((player) => player.rank)).toEqual([1, 2, 3, 4, 5]);

    for (let index = 1; index < ranking.length; index += 1) {
      expect(ranking[index - 1].rating).toBeGreaterThanOrEqual(ranking[index].rating);
    }
  });

  it('formata rating sempre com duas casas, para a coluna não dançar', () => {
    // `1.3` e `1.30` têm larguras diferentes; com tabular-nums e duas casas
    // fixas, os cinco ratings ficam alinhados.
    const ratings = Array.from(el.querySelectorAll('.ranking__row-rating'));

    // Sem esta linha o laço abaixo passa com zero elementos — e um seletor
    // renomeado deixaria o teste verde justamente quando ele deveria acusar.
    expect(ratings.length).toBe(4);

    // O que este teste guarda são as **duas casas**, e não o caractere que
    // separa: o separador é do idioma, e fixar `\.` na regex fazia o teste
    // reprovar em português por um motivo que não é o dele. Derivá-lo do
    // mesmo formatador que a tela usa mantém a intenção e o idioma juntos.
    const separador = formatDecimal(1.5, INTL_LOCALES[DEFAULT_LOCALE]).replace(/\d/g, '');
    const duasCasas = new RegExp(`^\\d[${ separador }]\\d{2}$`);

    for (const rating of ratings) {
      expect(rating.textContent?.trim()).toMatch(duasCasas);
    }
  });

  it('todo jogador abre o perfil', () => {
    const buttons = Array.from(
      el.querySelectorAll<HTMLButtonElement>('.ranking__hero, .ranking__row')
    );

    expect(buttons.length).toBe(5);

    // Sobe o `id`, e não o objeto: o ranking conhece um recorte do jogador, e
    // mandar esse recorte faria o mesmo perfil abrir pela metade vindo daqui.
    const ranking = catalog.ranking();

    buttons[0].click();
    expect(shell.openProfile()).toEqual({ kind: 'player', id: ranking[0].id });

    buttons[3].click();
    expect(shell.openProfile()?.id).toBe(ranking[3].id);
  });

  it('cai nas iniciais quando o retrato do agente não carrega', () => {
    // O retrato vem da CDN oficial: CSP do Host, rede fora do ar ou agente
    // novo fora da tabela caem todos aqui — e o slot precisa manter o tamanho
    // para a lista não saltar. Quem desenha é o `val-avatar`, dentro do
    // `val-agent-avatar`; o fallback é dele.
    const slot = el.querySelector<HTMLElement>('.ranking__hero val-avatar')!;
    const img = slot.querySelector('img');
    // O comentário acima prometia "manter o tamanho" e o teste não media nada:
    // a caixa entra na asserção para a promessa valer.
    const antes = slot.getBoundingClientRect();

    expect(img).toBeTruthy();

    img!.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    const initials = catalog.ranking()[0].nickname.slice(0, 2).toUpperCase();
    const depois = slot.getBoundingClientRect();

    expect(el.querySelector('.ranking__hero img')).toBeNull();
    expect(el.querySelector('.ranking__hero .avatar__initials')?.textContent?.trim())
      .toBe(initials);
    expect(depois.width).toBe(antes.width);
    expect(depois.height).toBe(antes.height);
  });
});
