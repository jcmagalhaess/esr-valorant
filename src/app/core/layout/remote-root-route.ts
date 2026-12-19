import { inject, InjectionToken } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

/**
 * A `ActivatedRoute` da **raiz deste remote** — a rota `''` do `LayoutComponent`.
 *
 * Existe porque navegação relativa no Angular sobe um segmento por `..` e
 * **para no teto da rota atual**: de `schedule/:filter`, um `..` chega a
 * `/schedule`, e o segundo não vira `/` — vira um `..` literal dentro da URL,
 * que não casa com rota nenhuma. O link não estoura, só não leva a lugar
 * algum. Contar `..` para alcançar uma irmã da agenda era, por isso, uma conta
 * que nunca ia fechar.
 *
 * O caminho óbvio seria `route.root`. Ele é exatamente o errado: federado,
 * a raiz do `Router` é a do **Host**, e sair de lá navega para fora do jogo —
 * o mesmo dano de um `routerLink` absoluto, só que mais difícil de ver em
 * review. Quem sabe onde este remote foi montado é o `LayoutComponent`, que é
 * o componente da rota raiz dele; por isso é ele quem provê este token.
 *
 * Uso: `[routerLink]="['event', id]" [relativeTo]="remoteRoot"`, ou
 * `router.navigate(['schedule', 'match', id], { relativeTo: remoteRoot })`.
 */
export const REMOTE_ROOT_ROUTE = new InjectionToken<ActivatedRoute>('REMOTE_ROOT_ROUTE', {
  /**
   * Sem o `LayoutComponent` por cima, cai na própria rota de quem injeta.
   *
   * O default não é para produção — lá o layout é a rota pai de tudo e sempre
   * sobrescreve. É para que um card continue montável sozinho num `TestBed`,
   * que é como metade dos specs deste repositório o monta. Sem ele, exigir o
   * token transformaria cada spec de componente num spec de layout.
   */
  factory: () => inject(ActivatedRoute),
});

/** Provider para o `LayoutComponent` — nenhum outro componente deve prover isto. */
export const provideRemoteRootRoute = () => ({
  provide: REMOTE_ROOT_ROUTE,
  useExisting: ActivatedRoute,
});
