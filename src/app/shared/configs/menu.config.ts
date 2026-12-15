import { IMenu } from '../interfaces/menu.interface';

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
