/**
 * Medir transbordo horizontal num `TestBed`.
 *
 * O critério de aceite é `document.documentElement.scrollWidth <=
 * window.innerWidth` em 375, 768 e 1440. **Isso não dá para testar
 * literalmente no Karma**: a janela do navegador é a do runner, não dá para
 * redimensioná-la por script (`window.resizeTo` é ignorado fora de janelas
 * abertas por `window.open`), e o `@media` responde à janela.
 *
 * O que estas funções fazem é a tradução honesta do critério: montam o
 * componente dentro de um contêiner de largura fixa e perguntam se **o
 * conteúdo dele** cabe. Um `scrollWidth` maior que a largura dada é
 * exatamente o que vira barra horizontal na página quando o layout está em
 * uma coluna, que é o caso em 375 e 768.
 *
 * **O que isto não cobre, e precisa estar claro:** as regras de `@media`
 * continuam avaliadas contra a janela do Karma, não contra a largura do
 * contêiner. Então um teste de 375px aqui mede o layout **desktop** espremido
 * em 375px — que é um caso mais severo do que o real, e por isso útil: se
 * passa espremido, passa com as regras de celular ativas. O inverso não vale,
 * e é por isso que não há como afirmar "responsivo" só com estes testes.
 * Verificação com a janela de verdade é manual, ou de um runner que controle a
 * viewport.
 */

/** As três larguras do critério de aceite. */
export const VIEWPORTS = {
  mobile: 375,
  tablet: 768,
  desktop: 1440,
} as const;

/**
 * Envolve o elemento do fixture num contêiner de largura fixa e devolve o
 * quanto o conteúdo transborda — `0` quando cabe.
 *
 * O contêiner entra no `document.body` de verdade: `scrollWidth` de um
 * elemento destacado é zero, e o teste passaria sempre.
 */
export function overflowAt(element: HTMLElement, width: number): number {
  const frame = document.createElement('div');

  frame.style.width = `${ width }px`;
  // `overflow: hidden` recortaria o transbordo e zeraria a medida; `auto` é o
  // que o navegador faz numa página de verdade.
  frame.style.overflow = 'auto';
  document.body.appendChild(frame);

  const parent = element.parentElement;
  const next = element.nextSibling;

  frame.appendChild(element);

  const overflow = Math.max(0, element.scrollWidth - width);

  // Devolve o elemento para onde estava: o `fixture` o destrói no fim do
  // teste, e um nó órfão no `body` vaza para o teste seguinte.
  if (parent !== null) parent.insertBefore(element, next);
  frame.remove();

  return overflow;
}

/** Alvo mínimo de toque do WCAG 2.5.5 (AAA) e do guia da Apple. */
export const MIN_TOUCH_TARGET = 44;

/**
 * A área **clicável** de um controle, que não é a caixa dele.
 *
 * Vários controles aqui são pílulas de 26px por decisão do DS e estendem o
 * alvo por um `::after` — medir só `getBoundingClientRect` reprovaria todos
 * eles sem que haja problema de toque. O pseudo-elemento não é alcançável por
 * `getBoundingClientRect`, então a medida sai de `getComputedStyle`.
 */
export function touchSize(element: Element): { width: number; height: number } {
  const box = element.getBoundingClientRect();
  const after = getComputedStyle(element, '::after');

  // `min-width`/`min-height` do `::after` são o que o mixin `touch-target`
  // declara; `normal`/`auto`/`0px` significam que não há extensão.
  const parse = (value: string): number => {
    const parsed = Number.parseFloat(value);

    return Number.isFinite(parsed) ? parsed : 0;
  };

  return {
    width: Math.max(box.width, parse(after.minWidth)),
    height: Math.max(box.height, parse(after.minHeight)),
  };
}
