/**
 * O glossário de esports — versionado, e com teste.
 *
 * Duas listas, e a diferença entre elas é a única decisão que importa aqui:
 *
 * - **`UNTRANSLATED`**: termo que o cenário lê igual em qualquer idioma. `ACS`,
 *   `KAST`, `Upper Bracket`, `Pick'em`. Traduzir vira ruído — "Taxa de Abates
 *   por Morte" não ajuda ninguém a ler um scoreboard, e quem procura K/D num
 *   site brasileiro procura por `K/D`. O valor é **idêntico nos três arquivos**,
 *   e `glossary.spec.ts` falha se um deles divergir.
 * - **`LOCALIZED`**: termo que **tem** forma local consagrada. `Free Agent` /
 *   `Agente Livre` / `Agente Libre`; `Best of 3` / `Melhor de 3` / `Al mejor de
 *   3`. Aqui a tradução é o certo, e o que o teste guarda é que as três formas
 *   existam e sejam diferentes onde devem ser.
 *
 * Nome próprio **não entra em nenhuma das duas** (regra 10): time, jogador,
 * torneio, liga e agente vêm do dado. `Americas`, `EMEA`, `Pacific` e `CN`
 * ficam em `common.regions` porque são rótulo de filtro, mas com o mesmo valor
 * nos três — são os nomes oficiais dos circuitos, não uma descrição.
 */

export const GLOSSARY_VERSION = 1;

/**
 * Chaves cujo valor é o mesmo nos três idiomas.
 *
 * Caminhos completos no dicionário, porque é assim que o teste os procura.
 */
export const UNTRANSLATED: readonly string[] = [
  'glossary.acs',
  'glossary.adr',
  'glossary.ban',
  'glossary.decider',
  'glossary.dpr',
  'glossary.grandFinal',
  'glossary.headToHead',
  'glossary.impact',
  'glossary.kast',
  'glossary.kd',
  'glossary.kdShort',
  'glossary.kpr',
  'glossary.lineA',
  'glossary.lineB',
  'glossary.lowerBracket',
  'glossary.matchCenter',
  'glossary.mvp',
  'glossary.pick',
  'glossary.pickem',
  'glossary.rating',
  'glossary.ratingShort',
  'glossary.scoreboard',
  'glossary.seed',
  'glossary.upperBracket',
  'glossary.valorant',
  'glossary.veto',
  'glossary.winRate',
  'common.regions.americas',
  'common.regions.cn',
  'common.regions.emea',
  'common.regions.pacific',
];

/** Um termo com as três formas. `undefined` em nenhuma: é o que o teste cobra. */
export interface IGlossaryTerm {
  key: string;
  en: string;
  'pt-BR': string;
  es: string;
  /** Por que este tem forma local, enquanto `ACS` não tem. */
  why: string;
}

export const LOCALIZED: readonly IGlossaryTerm[] = [
  {
    key: 'glossary.freeAgent',
    en: 'Free agent',
    'pt-BR': 'Agente livre',
    es: 'Agente libre',
    why: 'Forma consagrada nos três mercados; a imprensa local escreve assim.',
  },
  {
    key: 'glossary.bestOfShort',
    en: 'BO{count}',
    'pt-BR': 'MD{count}',
    es: 'BO{count}',
    why: '`MD3` é como o card já escrevia, e é o que o público brasileiro lê. '
      + '`BO3` é a forma internacional, usada em inglês e espanhol.',
  },
  {
    key: 'glossary.bestOfLong',
    en: 'Best of {count}',
    'pt-BR': 'Melhor de {count}',
    es: 'Al mejor de {count}',
    why: 'O Match Center escreve por extenso; as três formas existem na imprensa.',
  },
  {
    key: 'glossary.worldRank',
    en: 'World Rank',
    'pt-BR': 'Ranking mundial',
    es: 'Ranking mundial',
    why: 'Cabeçalho de informação, não jargão de scoreboard — traduz.',
  },
  {
    key: 'glossary.peakRank',
    en: 'Peak Rank',
    'pt-BR': 'Pico no ranking',
    es: 'Pico en el ranking',
    why: 'Mesmo caso do `World Rank`.',
  },
];

/** Todas as chaves do glossário, nas duas categorias. */
export function glossaryKeys(): string[] {
  return [...UNTRANSLATED, ...LOCALIZED.map((term) => term.key)].sort();
}
