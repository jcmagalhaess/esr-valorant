import { IMenu } from '../interfaces/menu.interface';

/**
 * Sub-navegação da tela de Schedule.
 *
 * As rotas são relativas de propósito. Este micro frontend é montado sob
 * `/valorant` pelo shell e na raiz quando roda sozinho; uma rota absoluta como
 * `/schedule/all` funcionaria apenas no segundo caso e, dentro do shell,
 * navegaria para fora dele.
 */
export const MENU_SCHEDULE: IMenu[] = [
  {
    label: 'All',
    route: 'all',
  },
  {
    label: 'Completed',
    route: 'completed',
  },
  {
    label: 'On Going',
    route: 'ongoing',
  },
  {
    label: 'Upcoming',
    route: 'upcoming',
  },
];
