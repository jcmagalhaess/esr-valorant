import { agentsForRole, roleForAgent } from './player.model';

describe('roleForAgent', () => {
  it('deduz a função do agente mais jogado', () => {
    expect(roleForAgent('Jett')).toBe('Duelista');
    expect(roleForAgent('Viper')).toBe('Controlador');
  });

  it('agente desconhecido vira Flex, que é honesto', () => {
    expect(roleForAgent('Agente Que Não Existe')).toBe('Flex');
  });

  it('nome que vem do prototype não vira função de jogador', () => {
    // `agent` é texto livre da origem (`asString`, sem forma fechada).
    // Indexando direto, `ROLE_BY_AGENT['constructor']` devolve a função do
    // prototype — truthy, então o `??` não a pegava, e o card de transferência
    // escrevia o corpo dela no lugar de "Duelista".
    for (const hostil of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
      expect(roleForAgent(hostil)).withContext(`agente ${ hostil }`).toBe('Flex');
    }
  });

  it('a lista de agentes de uma função sai do mesmo mapa', () => {
    // Derivada, e não uma segunda tabela: duas listas da mesma relação
    // divergem no primeiro agente novo.
    const duelistas = agentsForRole('Duelista');

    expect(duelistas.length).toBeGreaterThan(0);
    for (const agent of duelistas) expect(roleForAgent(agent)).toBe('Duelista');

    expect(agentsForRole('constructor')).toEqual([]);
  });
});
