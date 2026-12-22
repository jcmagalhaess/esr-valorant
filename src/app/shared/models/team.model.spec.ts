import { teamShort } from './team.model';

describe('teamShort', () => {
  it('usa a sigla escrita à mão quando o time tem uma', () => {
    expect(teamShort({ id: 'edward-gaming', name: 'EDward Gaming' })).toBe('EDG');
  });

  it('time fora da tabela cai nas iniciais, e não em vazio', () => {
    expect(teamShort({ id: 'time-novo', name: 'Time Novo Gaming' })).toBe('TNG');
  });

  it('id que vem do prototype não vira sigla', () => {
    // `constructor`, `tostring` e `valueof` passam por `asId` — são tudo
    // minúsculas e casam com a forma segura —, então chegam aqui vindos da
    // API. Indexando direto, `TEAM_SHORT['constructor']` devolve a função do
    // prototype, que é truthy e escapa do `??`: a coluna do ranking escrevia
    // `function Object() { [native code] }` no lugar de `SEN`.
    for (const hostil of ['constructor', 'tostring', 'valueof', 'hasownproperty']) {
      const sigla = teamShort({ id: hostil, name: 'Paper Rex' });

      expect(sigla).withContext(`id ${ hostil }`).toBe('PR');
    }
  });
});
