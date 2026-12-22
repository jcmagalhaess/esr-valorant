import { IMenu } from '../interfaces/menu.interface';

/**
 * A navegação principal do jogo. **Dívida de contrato conhecida.**
 *
 * Pelo contrato com o Host estas abas são `manifest.tabs`, e `activeTab`
 * pertence ao Host: o remote **pede** a troca por `setActiveTab` e quem escreve
 * na URL é ele. Como `@esr/host-contract` ainda não é dependência daqui — e o
 * expose `./manifest` ainda não existe —, elas vivem como rota local, do mesmo
 * jeito que `MENU_SCHEDULE` já vive.
 *
 * Declaradas aqui, e não espalhadas pelo template da casca, porque é **esta**
 * lista que vira `manifest.tabs` no dia do PR do contrato: `route` já tem a
 * forma segura que `tabIdMaxLength` e `isSafeRouteSegment` exigem, e `label`
 * cabe em `titleMaxLength`.
 *
 * `event` e não `events`: o detalhe do torneio mora em `event/:id`, e um
 * `routerLinkActive` sem `exact` sobre o mesmo prefixo é o que mantém a aba
 * marcada enquanto se navega dentro de um torneio. Com dois segmentos
 * diferentes, abrir um torneio apagaria a aba de onde a pessoa veio.
 */
export const MENU_MAIN: IMenu[] = [
  { label: 'Schedule', route: 'schedule' },
  { label: 'Live Play', route: 'live' },
  { label: 'Eventos', route: 'event' },
  { label: 'Statistics', route: 'stats' },
  { label: 'Ranking', route: 'ranking' },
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
    label: 'All',
    route: 'all',
  },
  {
    label: 'Live now',
    route: 'live-now',
  },
  {
    label: 'Upcoming',
    route: 'upcoming',
  },
  {
    label: 'Results',
    route: 'results',
  },
];
