import { toTeamRanking } from './adapters/team.adapter';
import { ITeamDetail } from '../../shared/models/team.model';
import { ALL_TEAM_DETAILS, teamRankingPayload } from './teams.fixture';

/**
 * O payload do Global Ranking, com a origem se comportando mal.
 *
 * O fixture sempre devolve dois recortes por time, então nada do que está aqui
 * acontece hoje. Com API acontece: `splits` é `asArray` no adapter, e um array
 * vazio é resposta perfeitamente válida para um time que ainda não publicou
 * elenco.
 */
describe('teamRankingPayload', () => {
  const semRecorte: ITeamDetail = {
    id: 'time-novo',
    name: 'Time Novo',
    logo: 'time-novo',
    region: 'americas',
    trophies: [],
    splits: [],
  };

  it('time sem recorte publicado sai da lista em vez de derrubar o ranking', () => {
    // A versão anterior chamava `rankScore(team.splits[0])` dentro do `map` e
    // só depois filtrava: o `undefined` estourava antes de ser descartado, e
    // um time sem split levava a aba Ranking inteira junto.
    expect(() => teamRankingPayload([semRecorte])).not.toThrow();

    expect(toTeamRanking(teamRankingPayload([semRecorte]))).toEqual([]);
  });

  it('o time degenerado não contamina os que estão ao lado dele', () => {
    // Item inválido some, a resposta continua — a mesma política dos adapters.
    const comLixo = toTeamRanking(teamRankingPayload([semRecorte, ...ALL_TEAM_DETAILS]));
    const limpo = toTeamRanking(teamRankingPayload());

    expect(comLixo.map((row) => row.team.id)).toEqual(limpo.map((row) => row.team.id));
  });

  it('sem recorte anterior a variação é "novo", e não "manteve"', () => {
    const [um] = ALL_TEAM_DETAILS;
    const soAtual: ITeamDetail = { ...um, splits: um.splits.slice(0, 1) };
    const [row] = toTeamRanking(teamRankingPayload([soAtual]));

    expect(row.previousPosition).toBeNull();
  });
});
