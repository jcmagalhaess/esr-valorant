import { IMenu } from '../interfaces/menu.interface';

/**
 * As seções que este remote implementa. **Não é mais uma barra de abas.**
 *
 * O `val-primary-nav` que renderizava esta lista saiu: as seções são do Host,
 * que já as publica na barra superior, e duas navegações idênticas na mesma
 * tela deixavam ambíguo quem manda em `activeTab` — que, pelo contrato, é o
 * Host. Quem troca de seção agora é a pílula de lá.
 *
 * A lista fica porque é **ela** que vira `manifest.tabs` no dia do PR do
 * contrato: `route` já tem a forma segura que `tabIdMaxLength` e
 * `isSafeRouteSegment` exigem, e o rótulo cabe em `titleMaxLength`.
 *
 * **O rótulo é uma chave**, e não o texto. Quem publicar o manifesto precisa
 * resolvê-la pelo `I18nService` antes de mandar para o Host — `manifest.tabs`
 * carrega texto, não chave, e o Host valida o tamanho do que recebe. Enquanto
 * o expose `./manifest` não existe, esta lista não é renderizada por ninguém.
 *
 * **Dívida restante:** `route` ainda é o caminho local (`live`, `event`,
 * `stats`), e não o `id` da seção no Host (`live-play`, `events`,
 * `statistics`). Enquanto divergirem, quem casa os dois é o
 * `remote-sections.config.ts` do Host — sem ele, metade das abas não encontra
 * rota filha e o Host cai no `coming-soon` com este remote no ar. Alinhar
 * `app.routes.ts` aos ids do Host aposenta esse mapa.
 */
export const MENU_MAIN: IMenu[] = [
  { labelKey: 'nav.schedule', route: 'schedule' },
  { labelKey: 'nav.live', route: 'live' },
  { labelKey: 'nav.events', route: 'event' },
  { labelKey: 'nav.statistics', route: 'stats' },
  { labelKey: 'nav.ranking', route: 'ranking' },
];

/**
 * Abas da tela de Schedule. As rotas casam com os valores de `:filter`
 * aceitos por `filterMatches`.
 *
 * São relativas de propósito. Este micro frontend é montado sob `/valorant`
 * pelo shell e na raiz quando roda sozinho; uma rota absoluta como
 * `/schedule/all` funcionaria apenas no segundo caso e, dentro do shell,
 * navegaria para fora dele.
 */
export const MENU_SCHEDULE: IMenu[] = [
  {
    labelKey: 'schedule.tabs.all',
    route: 'all',
  },
  {
    labelKey: 'schedule.tabs.liveNow',
    route: 'live-now',
  },
  {
    labelKey: 'schedule.tabs.upcoming',
    route: 'upcoming',
  },
  {
    labelKey: 'schedule.tabs.results',
    route: 'results',
  },
];
