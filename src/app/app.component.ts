import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';

type Theme = 'light' | 'dark';

/**
 * Raiz do modo **standalone**, e só dele.
 *
 * O Host importa `app.routes.ts`, que não passa por aqui: nada deste arquivo
 * entra no bundle federado. É por isso que o dublê do tema pode viver aqui sem
 * risco — federado, quem manda no tema é o Host, por `state.theme()`.
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  standalone: true,
  templateUrl: './app.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app.component.scss'
})
export class AppComponent {
  public title = 'esr-valorant';

  public readonly theme = signal<Theme>(initialTheme());

  constructor() {
    this._apply(this.theme());
  }

  public toggleTheme(): void {
    const next: Theme = this.theme() === 'dark' ? 'light' : 'dark';

    this.theme.set(next);
    this._apply(next);
  }

  /**
   * O atributo vai no `<html>`, e não no host deste componente, porque é lá que
   * o Host marcaria o tema — assim o `:host-context()` do layout é exercitado
   * do mesmo jeito nos dois modos.
   */
  private _apply(theme: Theme): void {
    document.documentElement.setAttribute('data-theme', theme);
  }
}

/**
 * Semente do tema rodando sozinho.
 *
 * Única leitura de `prefers-color-scheme` do remote, e fora do SCSS de
 * propósito: dois detectores de tema na mesma página divergem assim que a
 * pessoa alterna no Host. Aqui não há Host para divergir.
 */
function initialTheme(): Theme {
  return globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
