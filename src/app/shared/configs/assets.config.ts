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

export function teamLogo(name: string): string {
  return `${ ASSET_BASE }teams/${ name }.png`;
}

export function eventLogo(name: string): string {
  return `${ ASSET_BASE }events/${ name }.png`;
}
