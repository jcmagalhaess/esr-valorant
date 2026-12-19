import { TestBed } from '@angular/core/testing';
import { ShellStateService } from './shell-state.service';

/**
 * Construídos por código, e não escritos como literal no arquivo: num editor
 * esses caracteres são invisíveis, e quem revisa o diff não teria como ver o
 * que está sendo testado.
 */
const BEL = String.fromCharCode(0x07);
const RLO = String.fromCharCode(0x202e);

describe('ShellStateService', () => {
  let service: ShellStateService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ShellStateService);
  });

  describe('busca', () => {
    it('mantém o texto que a pessoa digitou', () => {
      service.setSearchQuery('aspas');

      expect(service.searchQuery()).toBe('aspas');
    });

    it('não escapa `<`, que numa busca é texto e não ataque', () => {
      // Quem escapa HTML é a interpolação do Angular, no render. Normalizar
      // aqui a ponto de mutilar a busca quebraria quem procura "<3".
      service.setSearchQuery('<3 LOUD');

      expect(service.searchQuery()).toBe('<3 LOUD');
    });

    it('remove controle C0 e override bidi', () => {
      // O RLO faz o texto renderizar ao contrário do que está no código-fonte;
      // num rótulo, é como um valor se passa por outro.
      service.setSearchQuery(`as${ BEL }pas${ RLO }`);

      expect(service.searchQuery()).toBe('aspas');
    });

    it('colapsa sequências de espaço', () => {
      service.setSearchQuery('LOUD    GC');

      expect(service.searchQuery()).toBe('LOUD GC');
    });

    it('preserva o espaço final, para dar para continuar digitando', () => {
      service.setSearchQuery('LOUD ');

      expect(service.searchQuery()).toBe('LOUD ');
    });

    it('corta no limite do contrato, para a busca não virar transporte de payload', () => {
      service.setSearchQuery('a'.repeat(500));

      expect(service.searchQuery().length).toBe(128);
    });
  });

  describe('ligas', () => {
    it('liga e desliga um filtro', () => {
      service.toggleLeague('vct-americas');
      expect(service.leagues()).toEqual(['vct-americas']);

      service.toggleLeague('vct-americas');
      expect(service.leagues()).toEqual([]);
    });

    it('ignora id fora da lista fechada', () => {
      // Sem a checagem, um id arbitrário viraria filtro ativo que não casa com
      // liga nenhuma — e a tela ficaria vazia sem explicação. `constructor` e
      // `__proto__` entram aqui pelo mesmo motivo que entraram em
      // `filterMatches`: lista fechada é a defesa, não o lookup.
      for (const id of ['nao-existe', 'constructor', '__proto__', 'toString']) {
        service.toggleLeague(id);
      }

      expect(service.leagues()).toEqual([]);
    });
  });

  it('limpa busca e ligas juntas', () => {
    service.setSearchQuery('aspas');
    service.toggleLeague('masters');

    expect(service.hasActiveFilters()).toBeTrue();

    service.clearFilters();

    expect(service.searchQuery()).toBe('');
    expect(service.leagues()).toEqual([]);
    expect(service.hasActiveFilters()).toBeFalse();
  });

  describe('pilha de perfis', () => {
    it('começa fechada', () => {
      expect(service.openProfile()).toBeNull();
      expect(service.canGoBack()).toBeFalse();
    });

    it('expõe só o topo — nunca dois diálogos ao mesmo tempo', () => {
      service.openPlayerProfile('aspas');
      service.openTeamProfile('leviatan');

      expect(service.openProfile()).toEqual({ kind: 'team', id: 'leviatan', splitId: null });
    });

    it('guarda o caminho de volta', () => {
      // É isto que torna os perfis navegáveis entre si: abrir o time de um
      // jogador e voltar devolve o jogador, em vez de fechar tudo.
      service.openPlayerProfile('aspas');
      service.openTeamProfile('leviatan');

      expect(service.canGoBack()).toBeTrue();

      service.backProfile();

      expect(service.openProfile()).toEqual({ kind: 'player', id: 'aspas' });
      expect(service.canGoBack()).toBeFalse();
    });

    it('voltar no primeiro perfil fecha a camada', () => {
      service.openPlayerProfile('aspas');
      service.backProfile();

      expect(service.openProfile()).toBeNull();
    });

    it('fechar derruba a pilha inteira, e não um passo', () => {
      service.openPlayerProfile('aspas');
      service.openTeamProfile('leviatan');
      service.openPlayerProfile('tenz');

      service.closeProfiles();

      expect(service.openProfile()).toBeNull();
      expect(service.canGoBack()).toBeFalse();
    });

    it('não empilha o perfil que já está aberto', () => {
      // O botão de voltar levaria à mesma tela e pareceria quebrado.
      service.openTeamProfile('leviatan');
      service.openTeamProfile('leviatan');

      expect(service.canGoBack()).toBeFalse();
    });

    it('não cresce sem limite num ciclo Jogador → Time → Jogador', () => {
      // O ciclo é natural e não tem fim; sem teto a pilha seguraria referência
      // de tudo por onde a pessoa passou.
      for (let index = 0; index < 40; index += 1) {
        service.openPlayerProfile(`p${ index }`);
        service.openTeamProfile(`t${ index }`);
      }

      let passos = 0;

      while (service.openProfile() !== null && passos < 100) {
        service.backProfile();
        passos += 1;
      }

      expect(passos).toBe(12);
    });

    it('carrega o split pedido junto com o time', () => {
      service.openTeamProfile('leviatan', '2025-s2');

      expect(service.openProfile()).toEqual({
        kind: 'team',
        id: 'leviatan',
        splitId: '2025-s2',
      });
    });
  });
});
