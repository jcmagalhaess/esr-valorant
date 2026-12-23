import {
  afterNextRender,
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { I18nService } from '../../../../core/i18n/i18n.service';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { TRANSFERS } from '../../data/transfers.fixture';
import {
  filterTransfers,
  TRANSFER_FILTER_LABEL_KEYS,
  TRANSFER_FILTERS,
  TransferFilter,
} from '../../models/transfer.model';
import { TransferCardComponent } from '../transfer-card/transfer-card.component';

/** Abaixo disto é tremor de mão num clique, e não arrasto. */
const DRAG_THRESHOLD = 6;

/** Arrasto em andamento: de onde partiu o dedo e onde o trilho estava. */
interface IDrag {
  pointerId: number;
  startX: number;
  startLeft: number;
  /** O quanto já andou, para separar clique de arrasto ao soltar. */
  distance: number;
}

/**
 * Carrossel de Mercado & Transferências.
 *
 * O trilho é um contêiner com rolagem, e não um `translateX` calculado em JS:
 * é o `scrollLeft` que o arrasto move e que o `scrollTo` das setas anima, o
 * teclado rola o contêiner de graça, e quantos cards cabem por página vira
 * decisão do CSS — o TS só mede, então mudar o breakpoint não exige mexer
 * aqui.
 *
 * O que **não** é do navegador é onde a página pousa. Barra de rolagem e
 * `scroll-snap` saíram: a barra competia com os dots e mudava de altura entre
 * sistemas, e o snap brigava com o arrasto — ele reposiciona o trilho a cada
 * quadro em que o `scrollLeft` muda, então o dedo puxava para um lado e o
 * navegador devolvia para o outro. Quem pousa é `_scrollTo`, nas setas, nos
 * dots e ao soltar o arrasto, sempre em múltiplo de uma página.
 */
@Component({
  selector: 'app-transfers-carousel',
  standalone: true,
  imports: [TransferCardComponent],
  templateUrl: './transfers-carousel.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './transfers-carousel.component.scss',
})
export class TransfersCarouselComponent {
  private readonly _shell = inject(ShellStateService);
  private readonly _destroyRef = inject(DestroyRef);

  /**
   * Opcional, e não `required`: com um filtro sem resultados o trilho não é
   * renderizado — o `@else` mostra o estado vazio. `viewChild.required`
   * lançaria justamente aí, no caminho mais comum de erro do usuário.
   */
  private readonly _track = viewChild<ElementRef<HTMLElement>>('track');

  public readonly t = inject(I18nService).t;

  public readonly filters = TRANSFER_FILTERS;
  public readonly labelKeys = TRANSFER_FILTER_LABEL_KEYS;
  public readonly activeFilter = this._shell.transferFilter;

  public readonly transfers = computed(() => filterTransfers(TRANSFERS, this.activeFilter()));

  public readonly page = signal(0);
  public readonly pages = signal(1);

  /** Só para o cursor e para desligar a seleção de texto enquanto arrasta. */
  public readonly dragging = signal(false);

  private _drag: IDrag | null = null;

  /**
   * Soltar o arrasto em cima de um card dispararia o `click` do botão e
   * abriria um perfil que ninguém pediu. Esta marca vive entre o `pointerup` e
   * o `click` que vem logo atrás dele.
   */
  private _suppressClick = false;

  public readonly canPrev = computed(() => this.page() > 0);
  public readonly canNext = computed(() => this.page() < this.pages() - 1);

  /** `[0, 1, …]` para os dots, derivado da medição do trilho. */
  public readonly dots = computed(() => Array.from({ length: this.pages() }, (_, i) => i));

  constructor() {
    afterNextRender(() => {
      const el = this._track()?.nativeElement;

      if (!el) return;

      const onScroll = () => this._readPage();
      el.addEventListener('scroll', onScroll, { passive: true });

      // Fase de captura, e não `(click)` no template: o clique precisa morrer
      // **antes** de chegar ao botão do card, e no borbulhamento ele já teria
      // aberto o perfil.
      const onClick = (event: MouseEvent) => {
        if (!this._suppressClick) return;

        this._suppressClick = false;
        event.preventDefault();
        event.stopPropagation();
      };
      el.addEventListener('click', onClick, true);

      // O trilho muda de largura sem a janela mudar — a sidebar colapsa em
      // 1024px e a área principal cresce. `resize` na window perderia isso.
      const observer = new ResizeObserver(() => this._measure());
      observer.observe(el);

      this._destroyRef.onDestroy(() => {
        el.removeEventListener('scroll', onScroll);
        el.removeEventListener('click', onClick, true);
        observer.disconnect();
      });
    });

    // Reage à troca de filtro: a lista muda, o `scrollWidth` muda junto, e
    // nem o ResizeObserver nem o evento de scroll percebem isso sozinhos.
    afterRenderEffect(() => {
      this.transfers();
      this._measure();
    });
  }

  public select(filter: string): void {
    this._shell.setTransferFilter(filter);
    this._scrollTo(0);
  }

  public isActive(filter: TransferFilter): boolean {
    return this.activeFilter() === filter;
  }

  public prev(): void {
    this._scrollTo(this.page() - 1);
  }

  public next(): void {
    this._scrollTo(this.page() + 1);
  }

  public goTo(index: number): void {
    this._scrollTo(index);
  }

  /**
   * Começa o arrasto, sem capturar o ponteiro ainda.
   *
   * Capturar aqui roubaria o `click` de todo botão de card — a captura só
   * entra no `pointermove`, depois que o movimento passa do limiar e já está
   * claro que é arrasto e não clique.
   */
  public onPointerDown(event: PointerEvent): void {
    const el = this._track()?.nativeElement;

    // Botão principal ou toque. Botão do meio e direito abrem menu e rolagem
    // automática do sistema, que não são desta tela.
    if (!el || !event.isPrimary || event.button !== 0) return;

    this._suppressClick = false;
    this._drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startLeft: el.scrollLeft,
      distance: 0,
    };
    this.dragging.set(true);
  }

  public onPointerMove(event: PointerEvent): void {
    const el = this._track()?.nativeElement;
    const drag = this._drag;

    if (!el || drag === null || event.pointerId !== drag.pointerId) return;

    const delta = event.clientX - drag.startX;

    drag.distance = Math.max(drag.distance, Math.abs(delta));

    if (drag.distance > DRAG_THRESHOLD && !el.hasPointerCapture(event.pointerId)) {
      // A partir daqui o ponteiro é do trilho: soltar fora dele, ou fora da
      // janela, ainda termina o arrasto aqui dentro.
      el.setPointerCapture(event.pointerId);
    }

    el.scrollLeft = drag.startLeft - delta;
  }

  /**
   * Solta e pousa na página mais próxima.
   *
   * Sem este pouso o trilho pararia onde a mão parou, com meio card à mostra —
   * é o papel que o `scroll-snap` tinha antes de brigar com o arrasto.
   */
  public onPointerUp(event: PointerEvent): void {
    const el = this._track()?.nativeElement;
    const drag = this._drag;

    if (drag === null || event.pointerId !== drag.pointerId) return;

    if (el?.hasPointerCapture(event.pointerId)) el.releasePointerCapture(event.pointerId);

    this._drag = null;
    this.dragging.set(false);

    // Não andou: foi um clique num card, e o clique é de quem o recebeu.
    if (drag.distance <= DRAG_THRESHOLD || !el || el.clientWidth === 0) return;

    this._suppressClick = true;
    this._scrollTo(Math.round(el.scrollLeft / el.clientWidth));
  }

  private _scrollTo(index: number): void {
    const el = this._track()?.nativeElement;

    if (!el) return;

    const target = Math.min(Math.max(index, 0), this.pages() - 1);

    el.scrollTo({ left: target * el.clientWidth, behavior: this._behavior() });

    // O `scroll` resolve a página de verdade quando a animação terminar; isto
    // é só para o estado dos botões e dos dots não ficar um quadro atrás.
    this.page.set(target);
  }

  /** Animação desligada é preferência declarada, não detalhe de estilo. */
  private _behavior(): ScrollBehavior {
    return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ? 'auto'
      : 'smooth';
  }

  private _measure(): void {
    const el = this._track()?.nativeElement;

    // Largura zero acontece com o componente ainda não medido; dividir aqui
    // daria Infinity e um número absurdo de dots.
    if (!el || el.clientWidth === 0) {
      this.pages.set(1);
      this.page.set(0);
      return;
    }

    this.pages.set(Math.max(1, Math.ceil(el.scrollWidth / el.clientWidth)));
    this._readPage();
  }

  private _readPage(): void {
    const el = this._track()?.nativeElement;

    if (!el || el.clientWidth === 0) return;

    this.page.set(Math.round(el.scrollLeft / el.clientWidth));
  }
}
