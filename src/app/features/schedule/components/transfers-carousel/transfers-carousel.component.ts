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
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { TRANSFERS } from '../../data/transfers.fixture';
import {
  filterTransfers,
  TRANSFER_FILTER_LABELS,
  TRANSFER_FILTERS,
  TransferFilter,
} from '../../models/transfer.model';
import { TransferCardComponent } from '../transfer-card/transfer-card.component';

/**
 * Carrossel de Mercado & Transferências.
 *
 * O trilho é um contêiner com rolagem nativa e `scroll-snap`, e não um
 * `translateX` calculado em JS. Três motivos: continua funcionando com swipe e
 * com a roda do mouse sem código extra, o teclado rola o contêiner de graça, e
 * quantos cards cabem por página vira decisão do CSS — o TS só mede, então
 * mudar o breakpoint não exige mexer aqui.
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

  public readonly filters = TRANSFER_FILTERS;
  public readonly labels = TRANSFER_FILTER_LABELS;
  public readonly activeFilter = this._shell.transferFilter;

  public readonly transfers = computed(() => filterTransfers(TRANSFERS, this.activeFilter()));

  public readonly page = signal(0);
  public readonly pages = signal(1);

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

      // O trilho muda de largura sem a janela mudar — a sidebar colapsa em
      // 1024px e a área principal cresce. `resize` na window perderia isso.
      const observer = new ResizeObserver(() => this._measure());
      observer.observe(el);

      this._destroyRef.onDestroy(() => {
        el.removeEventListener('scroll', onScroll);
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
