/**
 * Base dos assets deste micro frontend.
 *
 * Um caminho relativo como `assets/img/x.png` resolve contra a origem do
 * **documento**. Federado, o documento é o shell, então o navegador buscaria a
 * imagem em `shell/assets/...`, onde ela não existe — e todas as imagens daqui
 * voltariam 404.
 *
 * `import.meta.url` aponta para o chunk, que é sempre servido pela origem
 * deste remote, tanto em dev quanto em produção, federado ou rodando sozinho.
 *
 * Só a origem é aproveitada, e não o diretório do chunk: o conteúdo de
 * `public/` vai para a raiz da saída. A forma de dois argumentos
 * (`new URL(caminho, import.meta.url)`) seria tentadora, mas os bundlers a
 * tratam como referência a arquivo e reescrevem — o esbuild comia a barra
 * final e o caminho virava `assets/imgteams/...` no dev server.
 */
const ASSET_BASE = `${ new URL(import.meta.url).origin }/assets/img/`;

/**
 * Forma fechada do nome de arquivo, igual à de `isSafeRouteSegment` no contrato
 * com o Host.
 *
 * Hoje os nomes vêm de fixture e são todos seguros. Quando vierem da API, esta
 * checagem é o que impede `../../`, `//outro-dominio`, `data:` e `%2e%2e` de
 * chegarem a um `[src]` — por construção, e não por lista de bloqueio, que
 * sempre perde. Nome recusado devolve string vazia, e o `(error)` do `<img>`
 * cai no fallback que a tela já precisa ter.
 */
const SAFE_NAME = /^[a-z0-9][a-z0-9-]*$/;

function assetUrl(folder: string, name: string): string {
  return SAFE_NAME.test(name) ? `${ ASSET_BASE }${ folder }/${ name }.png` : '';
}

export function teamLogo(name: string): string {
  return assetUrl('teams', name);
}

export function eventLogo(name: string): string {
  return assetUrl('events', name);
}

/**
 * Retratos de agente, servidos pela CDN oficial.
 *
 * **A única imagem deste remote que não sai de `public/`**, e foi decisão
 * explícita: a arte dos agentes é da Riot, muda a cada agente novo e pesa
 * 400KB por retrato — versionar trinta deles aqui seria carregar 12MB de
 * binário que vence sozinho. Logos de time e de torneio continuam locais.
 *
 * O que isso custa, e que precisa estar na mesa:
 *
 * 1. **A CSP do Host tem que liberar `media.valorant-api.com` em `img-src`.**
 *    Sem isso o navegador recusa a imagem — e a tela não quebra, cai no
 *    fallback de iniciais do `val-avatar`, que é o mesmo caminho de antes.
 * 2. A tela passa a depender de um serviço de fora para desenhar. É o motivo
 *    de o fallback continuar sendo caminho normal, e não defesa decorativa.
 *
 * O `uuid` vem de uma **tabela fechada**, e não de interpolar o nome recebido
 * na URL: nome desconhecido devolve string vazia e cai nas iniciais, então não
 * há entrada por onde um valor da API vire parte de um endereço.
 */
const AGENT_UUID: Record<string, string> = {
  astra: '41fb69c1-4189-7b37-f117-bcaf1e96f1bf',
  breach: '5f8d3a7f-467b-97f3-062c-13acf203c006',
  brimstone: '9f0d8ba9-4140-b941-57d3-a7ad57c6b417',
  chamber: '22697a3d-45bf-8dd7-4fec-84a9e28c69d7',
  clove: '1dbf2edd-4729-0984-3115-daa5eed44993',
  cypher: '117ed9e3-49f3-6512-3ccf-0cada7e3823b',
  deadlock: 'cc8b64c8-4b25-4ff9-6e7f-37b4da43d235',
  fade: 'dade69b4-4f5a-8528-247b-219e5a1facd6',
  gekko: 'e370fa57-4757-3604-3648-499e1f642d3f',
  harbor: '95b78ed7-4637-86d9-7e41-71ba8c293152',
  iso: '0e38b510-41a8-5780-5e8f-568b2a4f2d6c',
  jett: 'add6443a-41bd-e414-f6ad-e58d267f4e95',
  // `KAY/O` normalizado: a chave é o nome sem o que não for letra ou dígito.
  kayo: '601dbbe7-43ce-be57-2a40-4abd24953621',
  killjoy: '1e58de9c-4950-5125-93e9-a0aee9f98746',
  neon: 'bb2a4828-46eb-8cd1-e765-15848195d751',
  omen: '8e253930-4c05-31dd-1b6c-968525494517',
  phoenix: 'eb93336a-449b-9c1b-0a54-a891f7921d69',
  raze: 'f94c3b30-42be-e959-889c-5aa313dba261',
  reyna: 'a3bfb853-43b2-7238-a4f1-ad90e9e46bcc',
  sage: '569fdd95-4d10-43ab-ca70-79becc718b46',
  skye: '6f2a04ca-43e0-be17-7f36-b3908627744d',
  sova: '320b2a48-4d9b-a075-30f1-1f93a9b638fa',
  tejo: 'b444168c-4e35-8076-db47-ef9bf368f384',
  viper: '707eab51-4836-f488-046a-cda6bf494859',
  vyse: 'efba5359-4016-a1e5-7626-b1ae76895940',
  waylay: 'df1cb487-4902-002e-5c17-d28e83e78588',
  yoru: '7f94d92c-4234-0a36-9646-3a87eb8b5c89',
};

const AGENT_BASE = 'https://media.valorant-api.com/agents/';

/**
 * `displayicon`, e não `killfeedportrait`: é o retrato quadrado de fundo
 * transparente que o próprio jogo usa na seleção de agente, e é o que a
 * referência mostra. O killfeed é um corte 2:1 que, recortado em quadrado,
 * decapita metade dos agentes.
 *
 * Peso: ~400KB por agente. Por isso o `<img>` do `val-avatar` é `lazy` — a
 * lista fechada de partidas não baixa retrato nenhum, e um accordion aberto
 * baixa os dez da partida, uma vez por sessão.
 */
export function agentAvatar(name: string): string {
  const key = name.toLowerCase().replace(/[^a-z0-9]/g, '');

  // `Object.hasOwn`, e não indexar direto: `constructor` e `toString` vêm do
  // prototype e devolvem valor truthy, e `agentAvatar('constructor')` montava
  // uma URL com `function Object() { [native code] }` no meio. Mesma política
  // do `get()` em `guards.ts`, pelo mesmo motivo — o nome vem do dado.
  if (!Object.hasOwn(AGENT_UUID, key)) return '';

  return `${ AGENT_BASE }${ AGENT_UUID[key] }/displayicon.png`;
}
