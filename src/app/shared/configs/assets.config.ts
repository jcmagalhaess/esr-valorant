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
 * `assets/img/agents` ainda não existe, então isto devolve uma URL que vai dar
 * 404. É intencional: o fallback de iniciais é o caminho normal até as imagens
 * entrarem, e já deixa o `(error)` exercitado de verdade.
 */
export function agentAvatar(name: string): string {
  return assetUrl('agents', name);
}
