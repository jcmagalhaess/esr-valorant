/**
 * **De onde o jogador é.** Uma pessoa, um país.
 *
 * Existe porque região e nacionalidade são coisas diferentes, e confundi-las
 * era um erro de domínio: **a região é do clube**. Um brasileiro que assina com
 * a FNATIC passa a competir em EMEA sem deixar de ser brasileiro, e uma tabela
 * que escrevia "EMEA" na linha dele estava descrevendo o contrato de trabalho
 * como se fosse a pessoa. Na primeira janela de transferências o dado mudava
 * sozinho — e mudava errado.
 *
 * Por isso o país mora aqui, chaveado pelo `id` do jogador, e a região continua
 * no time (`ITeamDetail.region`, `IMatch.region`), que é de quem ela é.
 *
 * **Módulo próprio, e não dentro de `players.fixture.ts`**, por causa do grafo
 * de imports: `players.fixture` já importa `players.registry`, então a registry
 * não pode importar de volta. Como as duas precisam do país — a registry para
 * a linha da tabela, o fixture para o perfil —, ele precisa de um terceiro
 * lugar que não dependa de nenhum dos dois. É o mesmo motivo de a região sair
 * da partida, e não do catálogo de times.
 *
 * Nome por extenso, e não bandeira: emoji de bandeira não renderiza no Windows
 * (o Chrome desenha o par de letras), e um `<img>` por país seria mais uma
 * origem para a CSP do Host liberar — por um dado que é texto.
 *
 * Quando a API chegar, este arquivo some e o país passa a vir no DTO do
 * jogador. O que fica é a separação: país é da pessoa, região é do clube.
 */

/**
 * Chave: o `id` do jogador, que é o nick em minúsculas — a mesma chave de
 * `players.fixture`. Um segundo identificador para manter em sincronia com o
 * primeiro é só mais uma forma de divergir.
 */
const NATIONALITY: Record<string, string> = {
  // LEVIATÁN
  aspas: 'Brasil',
  mazino: 'Chile',
  tex: 'Argentina',
  kingg: 'Chile',
  c0m: 'Argentina',

  // G2 Esports
  demon1: 'Estados Unidos',
  leaf: 'Estados Unidos',
  trent: 'Estados Unidos',
  valyn: 'Estados Unidos',
  jonahp: 'Estados Unidos',

  // Sentinels
  zekken: 'Estados Unidos',
  tenz: 'Canadá',
  johnqt: 'Marrocos',
  sacy: 'Brasil',
  zellsis: 'Estados Unidos',

  // LOUD GC
  cauanzin: 'Brasil',
  bstrdd: 'Brasil',
  nuvem: 'Brasil',
  lucia: 'Brasil',
  drufinho: 'Brasil',

  // MIBR GC
  heat: 'Brasil',
  bizerra: 'Brasil',
  lulu: 'Brasil',
  kaahzinha: 'Brasil',
  nix: 'Brasil',

  // FNATIC
  derke: 'Finlândia',
  alfajer: 'Turquia',
  boaster: 'Reino Unido',
  chronicle: 'Rússia',
  leo: 'Suécia',

  // Team Heretics
  wo0t: 'Espanha',
  miniboo: 'Espanha',
  benjyfishy: 'Reino Unido',
  riens: 'Turquia',
  patitek: 'Polônia',

  // Paper Rex
  f0rsaken: 'Indonésia',
  something: 'Rússia',
  jinggg: 'Singapura',
  d4v41: 'Malásia',
  mindfreak: 'Indonésia',

  // DRX
  buzz: 'Coreia do Sul',
  mako: 'Coreia do Sul',
  rb: 'Coreia do Sul',
  foxy9: 'Coreia do Sul',
  zest: 'Coreia do Sul',

  // EDward Gaming
  zmjjkk: 'China',
  chichoo: 'China',
  nobody: 'China',
  smoggy: 'China',
  haodong: 'China',

  // Bilibili Gaming
  whzy: 'China',
  autumn: 'China',
  lysoar: 'China',
  rin: 'China',
  gru: 'China',

  // Team Liquid Brazil
  agustina: 'Argentina',
  mila: 'Brasil',
  sofia: 'Brasil',
  luana: 'Brasil',

  // TBS GC
  karmen: 'Argentina',
  yuki: 'Brasil',
  paula: 'Brasil',
  rafa: 'Brasil',
  bia: 'Brasil',
};

/**
 * O país de um jogador, ou `''` para quem não está na tabela.
 *
 * `Object.hasOwn` antes de indexar, e não `NATIONALITY[id] ?? ''`: o `id` vem
 * do dado e `constructor` é tudo minúscula, então passa por `asId` e volta do
 * prototype como função — truthy, escapa do `??` e sairia escrita na coluna.
 * É o mesmo buraco que `agentAvatar()`, `teamShort()` e `roleForAgent()` já
 * fecharam, pelo mesmo motivo.
 *
 * `''` é resposta válida: a tabela escreve um travessão em vez de inventar
 * nacionalidade, que é a única coisa pior do que não saber de onde a pessoa é.
 */
export function nationalityOf(id: string): string {
  return Object.hasOwn(NATIONALITY, id) ? NATIONALITY[id] : '';
}
