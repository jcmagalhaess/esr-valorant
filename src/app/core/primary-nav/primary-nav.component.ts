import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MENU_MAIN } from '../../shared/configs/menu.config';
import { IMenu } from '../../shared/interfaces/menu.interface';
import { REMOTE_ROOT_ROUTE } from '../layout/remote-root-route';

/**
 * A fileira de abas do jogo: Schedule, Live Play, Eventos, Statistics, Ranking.
 *
 * Prefixo `val-` pelo mesmo motivo de `val-play-now`: o Host tem componentes
 * homônimos e os dois convivem no mesmo documento.
 *
 * **Os links resolvem contra a raiz do remote**, via `[relativeTo]`. Absoluto
 * (`/schedule`) funcionaria rodando sozinho e, dentro do Host, navegaria para
 * fora do Valorant; contar `..` daqui também não fecha, porque esta barra fica
 * montada enquanto o outlet troca de tela e não há um número fixo de segmentos
 * para subir — de `schedule/match/:id` seriam dois, de `ranking` seria um, e o
 * segundo `..` sairia literal na URL.
 *
 * `routerLinkActive` **sem** `exact`, de propósito: é o que mantém `Schedule`
 * marcada dentro do Match Center e `Eventos` marcada dentro de um torneio. O
 * risco de prefixo — um `id` que começa com o nome de outra aba — não existe
 * aqui porque o Router casa por segmento inteiro, e não por `startsWith`.
 */
@Component({
  selector: 'val-primary-nav',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './primary-nav.component.html',
  styleUrl: './primary-nav.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrimaryNavComponent {
  protected readonly links: readonly IMenu[] = MENU_MAIN;

  protected readonly remoteRoot = inject(REMOTE_ROOT_ROUTE);
}
