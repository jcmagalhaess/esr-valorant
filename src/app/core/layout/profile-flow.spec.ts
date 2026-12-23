import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes as remoteRoutes } from '../../app.routes';
import { VALORANT_FETCH } from '../data/valorant-assets.service';
import { ShellStateService } from '../state/shell-state.service';

/**
 * O caminho entre as quatro telas novas e a pilha de perfis — **com foco**.
 *
 * Os specs de tela provam que clicar empilha o perfil certo no
 * `ShellStateService`. O que nenhum deles vê é o que acontece depois: o modal
 * precisa existir no DOM, receber o foco, devolver o foco ao gatilho quando
 * fecha e não deixar dois diálogos na tela. Essa parte só aparece montando a
 * tela **dentro** do `LayoutComponent`, que é quem renderiza a camada e quem
 * guarda o gatilho — e é a parte que silencia primeiro quando alguém mexe no
 * `ModalShellComponent`.
 */
describe('fluxo entre telas e perfis, com foco', () => {
  let harness: RouterTestingHarness;
  let shell: ShellStateService;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(remoteRoutes),
        { provide: VALORANT_FETCH, useValue: () => Promise.reject(new Error('offline')) },
      ],
    });

    harness = await RouterTestingHarness.create();
    shell = TestBed.inject(ShellStateService);
    shell.clearFilters();
    shell.closeProfiles();
  });

  /** O documento inteiro: a camada é irmã do outlet, não filha da tela. */
  function query<T extends Element>(selector: string): T | null {
    return harness.routeNativeElement?.querySelector<T>(selector) ?? null;
  }

  function queryAll<T extends Element>(selector: string): T[] {
    return Array.from(harness.routeNativeElement?.querySelectorAll<T>(selector) ?? []);
  }

  /**
   * Clique como o navegador faz: foco **antes** do `click`.
   *
   * `HTMLElement.click()` sozinho não move o foco, e é exatamente do foco que
   * o `LayoutComponent` tira o gatilho para onde devolver depois. Um teste que
   * só chama `click()` nunca exercita o caminho de volta.
   */
  async function pressionar(element: HTMLElement): Promise<void> {
    element.focus();
    element.click();
    harness.detectChanges();
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  async function apertarEsc(): Promise<void> {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    harness.detectChanges();
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  function dialogo(): HTMLElement | null {
    return query<HTMLElement>('[role="dialog"]');
  }

  describe('Statistics → Jogador → Time → voltar', () => {
    it('percorre os três passos sem nunca ter dois diálogos na tela', async () => {
      await harness.navigateByUrl('/stats');

      const linha = query<HTMLButtonElement>('.stats__player')!;
      const nick = linha.querySelector('.stats__nickname')!.textContent!.trim();

      await pressionar(linha);

      expect(query('val-player-profile')).withContext('o perfil não abriu').toBeTruthy();
      expect(query('.player-profile__name')?.textContent?.trim()).toBe(nick);
      expect(queryAll('[role="dialog"]').length).toBe(1);

      // Jogador → Time, pelo botão do time dentro do modal.
      await pressionar(query<HTMLButtonElement>('.player-profile__team')!);

      expect(query('val-team-profile')).withContext('o time não abriu').toBeTruthy();
      expect(query('val-player-profile')).withContext('dois diálogos na tela').toBeNull();
      expect(queryAll('[role="dialog"]').length).toBe(1);

      // O botão de voltar só existe a partir do segundo perfil — é o que
      // separa "fechar" de "desfazer um passo".
      const voltar = query<HTMLButtonElement>('[aria-label="Voltar"]');

      expect(voltar).withContext('sem botão de voltar no segundo perfil').toBeTruthy();

      await pressionar(voltar!);

      expect(query('val-player-profile')).toBeTruthy();
      expect(query('.player-profile__name')?.textContent?.trim()).toBe(nick);
      expect(query('[aria-label="Voltar"]'))
        .withContext('o primeiro perfil não tem para onde voltar')
        .toBeNull();
    });

    it('o foco entra no diálogo ao abrir e volta ao gatilho ao fechar com Esc', async () => {
      await harness.navigateByUrl('/stats');

      const gatilho = query<HTMLButtonElement>('.stats__player')!;

      await pressionar(gatilho);

      // Sem isto o teclado continua na tabela atrás da camada, e o `Esc`
      // fecharia algo que nunca foi focado.
      expect(document.activeElement).toBe(dialogo());

      await apertarEsc();

      expect(query('val-player-profile')).toBeNull();
      // Sem o restore, o teclado volta para o início do documento — que,
      // federado, é o topo do **Host**, e não esta tabela.
      expect(document.activeElement).toBe(gatilho);
    });

    it('o foco volta ao **primeiro** gatilho, e não ao botão que já saiu do DOM', async () => {
      // Jogador → Time troca o conteúdo da camada sem fechá-la: o botão que
      // abriu o time vive dentro do modal do jogador e deixa de existir. Um
      // restore por casca devolveria o foco a um nó órfão, e o teclado cairia
      // no `<body>`.
      await harness.navigateByUrl('/stats');

      const gatilho = query<HTMLButtonElement>('.stats__player')!;

      await pressionar(gatilho);
      await pressionar(query<HTMLButtonElement>('.player-profile__team')!);
      await apertarEsc();

      expect(document.activeElement).toBe(gatilho);
    });
  });

  describe('Ranking → elenco → Jogador', () => {
    it('o chip do elenco abre o jogador daquele chip, e não o primeiro da lista', async () => {
      await harness.navigateByUrl('/ranking');

      // O terceiro chip da primeira linha: o primeiro passaria mesmo com o id
      // ignorado e o modal abrindo sempre no topo do elenco.
      const chip = queryAll<HTMLButtonElement>('.ranking__row .ranking__chip')[2];
      const nick = chip.querySelector('.ranking__chip-name')!.textContent!.trim();

      await pressionar(chip);

      expect(query('.player-profile__name')?.textContent?.trim()).toBe(nick);
    });

    it('o time da linha abre no recorte anunciado, e o Esc devolve o foco ao chip', async () => {
      await harness.navigateByUrl('/ranking');

      const gatilho = query<HTMLButtonElement>('.ranking__team')!;
      const nome = gatilho.querySelector('.ranking__name')!.textContent!.trim();

      await pressionar(gatilho);

      expect(query('val-team-profile')).toBeTruthy();
      // O nome do time no modal termina com o nome da linha: a linha mostra
      // sigla + nome, o cabeçalho do modal mostra só o nome.
      expect(nome).toContain(query('.team-profile__name')!.textContent!.trim());

      await apertarEsc();

      expect(query('val-team-profile')).toBeNull();
      expect(document.activeElement).toBe(gatilho);
    });

    it('Time → Jogador → voltar devolve o time, e não fecha a camada', async () => {
      await harness.navigateByUrl('/ranking');

      await pressionar(query<HTMLButtonElement>('.ranking__team')!);

      const slot = query<HTMLButtonElement>('.team-profile__slot')!;
      const nick = slot.querySelector('.team-profile__slot-name')!.textContent!.trim();

      await pressionar(slot);

      expect(query('.player-profile__name')?.textContent?.trim()).toBe(nick);

      await pressionar(query<HTMLButtonElement>('[aria-label="Voltar"]')!);

      expect(query('val-team-profile')).withContext('voltar fechou tudo').toBeTruthy();
    });
  });

  describe('Eventos → torneio → Time', () => {
    it('o time do quadro do torneio abre o perfil em camada sobre a tela cheia', async () => {
      await harness.navigateByUrl('/event');

      const card = query<HTMLAnchorElement>('.events__card')!;

      await harness.navigateByUrl(card.getAttribute('href')!);

      const gatilho = query<HTMLButtonElement>('.event__team');

      expect(gatilho).withContext('o torneio não listou time algum').toBeTruthy();

      await pressionar(gatilho!);

      expect(query('val-team-profile')).toBeTruthy();
      // Camada, e não navegação: a tela do torneio continua montada atrás.
      expect(query('app-event-detail .event__name')).toBeTruthy();

      await apertarEsc();

      expect(query('val-team-profile')).toBeNull();
      expect(document.activeElement).toBe(gatilho);
    });
  });

  describe('a pilha não cresce sem limite', () => {
    it('abrir o mesmo perfil duas vezes seguidas não empilha duas camadas', async () => {
      // O botão de voltar levaria à mesma tela e pareceria quebrado.
      await harness.navigateByUrl('/ranking');

      await pressionar(query<HTMLButtonElement>('.ranking__team')!);

      expect(query('[aria-label="Voltar"]')).toBeNull();

      // De dentro do perfil do time, clicar no próprio time de novo: o
      // oponente de uma partida recente é outro time, então o caminho aqui é
      // pelo `ShellStateService`, que é quem decide.
      const antes = shell.canGoBack();

      shell.openTeamProfile(shell.openProfile()!.id);
      harness.detectChanges();

      expect(shell.canGoBack()).toBe(antes);
    });
  });
});
