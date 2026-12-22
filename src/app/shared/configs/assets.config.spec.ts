import { agentAvatar, eventLogo, teamLogo } from './assets.config';

describe('assets.config', () => {
  describe('retratos de agente', () => {
    it('resolve o agente pela tabela oficial', () => {
      const jett = agentAvatar('jett');

      expect(jett).toContain('https://media.valorant-api.com/agents/');
      expect(jett.endsWith('/displayicon.png')).toBeTrue();
    });

    it('aceita o nome como ele aparece no dado, em qualquer caixa', () => {
      expect(agentAvatar('Jett')).toBe(agentAvatar('jett'));
      // `KAY/O` normalizado: a chave é o nome sem o que não for letra ou dígito.
      expect(agentAvatar('KAY/O')).toBe(agentAvatar('kayo'));
      expect(agentAvatar('kayo')).not.toBe('');
    });

    it('devolve vazio para agente fora da tabela, em vez de montar uma URL', () => {
      // O vazio cai no fallback de iniciais do `val-avatar`. É o que garante
      // que nada vindo da API vire parte de um endereço: a tabela é fechada,
      // e não uma interpolação do nome recebido.
      for (const hostil of ['', 'agente-que-nao-existe', '../../etc/passwd', 'constructor', '__proto__']) {
        expect(agentAvatar(hostil)).withContext(hostil).toBe('');
      }
    });

    it('cobre todos os agentes que o fixture usa', () => {
      const usados = [
        'jett', 'raze', 'neon', 'omen', 'viper', 'astra', 'killjoy',
        'cypher', 'sage', 'sova', 'skye', 'breach', 'fade',
      ];

      for (const agente of usados) {
        expect(agentAvatar(agente)).withContext(agente).not.toBe('');
      }
    });
  });

  describe('logos locais', () => {
    it('serve time e torneio da origem **deste** remote', () => {
      // Caminho relativo resolveria contra o documento, que federado é o Host
      // — e voltaria 404. Ver o comentário no topo de `assets.config.ts`.
      expect(teamLogo('leviatan')).toContain('/assets/img/teams/leviatan.png');
      expect(eventLogo('valorant-champions-2024'))
        .toContain('/assets/img/events/valorant-champions-2024.png');
    });

    it('recusa nome fora da forma segura', () => {
      for (const hostil of ['../../secrets', '//outra-origem/x', 'data:image/png;base64,AAA', '']) {
        expect(teamLogo(hostil)).withContext(hostil).toBe('');
      }
    });
  });
});
