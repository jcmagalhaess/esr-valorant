import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes as remoteRoutes } from '../../app.routes';
import { VALORANT_FETCH } from '../data/valorant-assets.service';
import { ClockService } from './clock.service';
import { ShellStateService } from './shell-state.service';

/**
 * As **emendas com o Host**, exercitadas pela tela.
 *
 * `ShellStateService` e `ClockService` existem para que, no dia em que
 * `@esr/host-contract` entrar, `state.searchQuery()`, `state.theme()`,
 * `state.timezone()` e `state.now()` passem a alimentá-los sem que nenhum
 * componente mude. Os specs de serviço provam que eles guardam o valor; os
 * specs de tela provam que cada tela lê o seu. O que falta entre os dois — e é
 * o que esta suíte cobre — é a propriedade que o contrato de fato exige:
 *
 * - **uma** busca, **uma** região e **uma** preferência de spoiler para as
 *   quatro telas, e não uma cópia por tela;
 * - **um** relógio, do qual tudo que mostra hora depende. Mexer no relógio
 *   muda a tela; se não muda, algum componente tem o seu — que é exatamente o
 *   que a regra 3 proíbe, e o que nenhum teste de componente isolado vê.
 */
describe('as emendas com o Host, vistas da tela', () => {
  let harness: RouterTestingHarness;
  let shell: ShellStateService;
  let clock: ClockService;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(remoteRoutes),
        { provide: VALORANT_FETCH, useValue: () => Promise.reject(new Error('offline')) },
      ],
    });

    harness = await RouterTestingHarness.create();
    shell = TestBed.inject(ShellStateService);
    clock = TestBed.inject(ClockService);
    shell.clearFilters();
    shell.closeProfiles();
  });

  function raiz(): HTMLElement {
    return harness.routeNativeElement as HTMLElement;
  }

  function textos(selector: string): string[] {
    return Array.from(raiz().querySelectorAll(selector)).map(
      (element) => element.textContent?.trim() ?? ''
    );
  }

  describe('um estado só para as quatro telas', () => {
    it('a região escolhida numa tela continua valendo na seguinte', async () => {
      // O chip é o mesmo componente nas quatro, e a região mora no shell. Com
      // a fileira escrita em cada tela, trocar de aba zeraria o recorte — e a
      // pessoa descobriria no momento em que a lista voltasse ao tamanho
      // original sem ela ter pedido.
      await harness.navigateByUrl('/ranking');

      const timesSemFiltro = raiz().querySelectorAll('.ranking__row').length;

      await harness.navigateByUrl('/stats');

      const antes = raiz().querySelectorAll('.stats__row').length;

      shell.setRegion('emea');
      harness.detectChanges();

      const depois = raiz().querySelectorAll('.stats__row').length;

      expect(depois).toBeGreaterThan(0);
      expect(depois).toBeLessThan(antes);

      await harness.navigateByUrl('/ranking');

      // O chip de EMEA já nasce marcado na tela nova, e a lista chega
      // recortada — e não cheia para só depois reagir a um clique.
      const marcado = Array.from(
        raiz().querySelectorAll('.regions__chip[aria-pressed="true"]')
      ).map((chip) => chip.textContent?.trim());

      expect(marcado).toEqual(['EMEA']);
      expect(raiz().querySelectorAll('.ranking__row').length)
        .toBeLessThan(timesSemFiltro);
    });

    it('Live Play também obedece à região — e não só a agenda e a tabela', async () => {
      // A tela monta `val-region-filter` na barra de ferramentas; sem o filtro
      // chegando a `visibleMatches`, os chips ficariam decorativos.
      await harness.navigateByUrl('/live');

      const antes = raiz().querySelectorAll('app-match-card').length;

      expect(antes).toBeGreaterThan(0);

      shell.setRegion('cn');
      harness.detectChanges();

      expect(raiz().querySelectorAll('app-match-card').length).toBeLessThan(antes);
    });

    it('a busca digitada na barra de filtros chega à tela do outlet', async () => {
      // O caminho inteiro: campo (amanhã, a topbar do Host) → `ShellStateService`
      // → `computed` da tela. Os specs de tela escrevem direto no serviço e
      // pulam o primeiro trecho.
      await harness.navigateByUrl('/stats');

      const campo = raiz().querySelector<HTMLInputElement>('.filter-bar__input')!;

      campo.value = 'aspas';
      campo.dispatchEvent(new Event('input'));
      harness.detectChanges();

      expect(raiz().querySelectorAll('.stats__row').length).toBe(1);
      expect(raiz().querySelector('.stats__nickname')?.textContent?.trim()).toBe('aspas');
    });

    it('"Limpar filtros" apaga a busca e **não** desliga o Sem Spoilers', async () => {
      // Sem Spoilers é preferência de privacidade, e não filtro: desligá-la num
      // botão que promete outra coisa revelaria placares que a pessoa pediu
      // para não ver.
      await harness.navigateByUrl('/live');

      raiz().querySelector<HTMLButtonElement>('.spoilers')!.click();
      shell.setSearchQuery('LEV');
      harness.detectChanges();

      expect(shell.spoilerFree()).toBeTrue();

      raiz().querySelector<HTMLButtonElement>('.filter-bar__clear')!.click();
      harness.detectChanges();

      expect(shell.searchQuery()).toBe('');
      expect(shell.spoilerFree()).withContext('o botão de limpar revelou spoiler').toBeTrue();
      expect(raiz().querySelector('.match__points')).toBeNull();
    });

    it('o Sem Spoilers ligado na Live Play já vale na agenda', async () => {
      await harness.navigateByUrl('/live');

      raiz().querySelector<HTMLButtonElement>('.spoilers')!.click();
      harness.detectChanges();

      await harness.navigateByUrl('/schedule/results');

      expect(raiz().querySelector('.spoilers')?.getAttribute('aria-pressed')).toBe('true');
      expect(raiz().querySelector('.match__points'))
        .withContext('o placar apareceu em outra tela com o modo ligado')
        .toBeNull();
    });
  });

  describe('um relógio só', () => {
    const ANO = 365 * 24 * 60 * 60 * 1000;

    it('mover o relógio para frente muda o estado dos torneios na grade', async () => {
      // Se qualquer coisa aqui lesse `new Date()`, o badge continuaria onde
      // estava: é a forma de provar a regra 3 pelo comportamento, sem precisar
      // caçar a chamada no código.
      await harness.navigateByUrl('/event');

      clock.set(new Date(Date.now() + 10 * ANO));
      harness.detectChanges();

      const futuro = textos('.events__badge');

      expect(futuro.length).toBeGreaterThan(0);
      expect(futuro.join(' ')).toContain('Finalizado');
      expect(futuro.join(' ')).not.toContain('Em breve');

      clock.set(new Date(Date.now() - 10 * ANO));
      harness.detectChanges();

      const passado = textos('.events__badge');

      expect(passado.join(' ')).toContain('Em breve');
      expect(passado.join(' ')).not.toContain('Finalizado');
    });

    it('a contagem regressiva anda com o relógio do shell, e não com o da máquina', async () => {
      await harness.navigateByUrl('/schedule/upcoming');

      const ler = () => raiz().querySelector('app-countdown')?.textContent?.trim() ?? '';

      clock.set(new Date(Date.now()));
      harness.detectChanges();

      const antes = ler();

      expect(antes).withContext('nenhuma partida futura na aba').toMatch(/^\d{2}:\d{2}:\d{2}$/);

      // Uma hora à frente: o mesmo contador tem que ter perdido uma hora.
      clock.set(new Date(Date.now() + 60 * 60 * 1000));
      harness.detectChanges();

      const depois = ler();

      expect(depois).not.toBe(antes);
      expect(Number(depois.slice(0, 2))).toBe(Number(antes.slice(0, 2)) - 1);
    });

    it('todos os contadores da tela marcam o mesmo instante', async () => {
      // O motivo de não haver `setInterval` por componente: cinco timers
      // disparam em milissegundos diferentes, e a mesma partida mostra
      // segundos distintos em dois cards.
      await harness.navigateByUrl('/schedule/upcoming');

      clock.set(new Date(Date.UTC(2026, 0, 1, 12, 0, 0)));
      harness.detectChanges();

      const primeiro = textos('app-countdown');

      expect(primeiro.length).toBeGreaterThan(1);

      // Dois contadores de partidas diferentes não têm o mesmo valor — o que
      // tem que bater é o **segundo**, que sai do mesmo instante.
      const segundos = new Set(primeiro.map((label) => label.slice(-2)));

      expect(segundos.size).withContext(`contadores fora de sincronia: ${ primeiro }`).toBe(1);
    });

    it('trocar o fuso muda a hora escrita no card, sem mexer na partida', async () => {
      await harness.navigateByUrl('/schedule/upcoming');

      clock.setTimezone('America/Fortaleza');
      harness.detectChanges();

      const fortaleza = textos('.match__subline');

      clock.setTimezone('Asia/Tokyo');
      harness.detectChanges();

      const toquio = textos('.match__subline');

      expect(fortaleza.length).toBeGreaterThan(0);
      expect(toquio).not.toEqual(fortaleza);

      // E fuso que o `Intl` não conhece é ignorado, em vez de derrubar a
      // formatação da tela inteira para o fuso do dispositivo.
      clock.setTimezone('Nao/Existe');
      harness.detectChanges();

      expect(textos('.match__subline')).toEqual(toquio);
    });
  });
});
