import { MATCHES } from '../../features/schedule/data/schedule.fixture';
import { nationalityOf } from './nationalities';

describe('nationalities', () => {
  /** Todo jogador que aparece numa composição da agenda, sem repetir. */
  const ids = [
    ...new Set(
      MATCHES.flatMap((match) =>
        [...match.team1.roster, ...match.team2.roster].map((player) => player.id)
      )
    ),
  ];

  it('todo jogador que a tabela lista tem nacionalidade', () => {
    // Uma coluna com travessão em quarenta das sessenta linhas não demonstra a
    // tela, demonstra o buraco — é a mesma razão de o perfil abrir para todo
    // mundo, e não só para os seis nomes com biografia escrita.
    expect(ids.length).toBeGreaterThan(50);

    for (const id of ids) {
      expect(nationalityOf(id)).withContext(`jogador ${ id } sem país`).not.toBe('');
    }
  });

  it('id desconhecido devolve vazio, e não inventa um país', () => {
    expect(nationalityOf('nao-existe')).toBe('');
  });

  it('não alcança o prototype pelo id', () => {
    // `constructor` é tudo minúscula e passa por `asId`, então um id assim
    // chega aqui vindo da API. Indexar direto devolveria a função — truthy,
    // escapando do `??` — e ela sairia escrita na coluna de país.
    for (const hostil of ['constructor', 'toString', '__proto__', 'valueOf']) {
      expect(nationalityOf(hostil)).withContext(hostil).toBe('');
    }
  });

  it('a nacionalidade não acompanha a região do clube', () => {
    // O ponto do arquivo: região é do clube, país é da pessoa. Os Sentinels
    // competem em Americas e têm um marroquino e um canadense no elenco.
    expect(nationalityOf('johnqt')).toBe('Marrocos');
    expect(nationalityOf('tenz')).toBe('Canadá');
    expect(nationalityOf('sacy')).toBe('Brasil');
  });
});
