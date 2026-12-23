import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { I18nService } from './core/i18n/i18n.service';
import { LOCALES } from './core/i18n/locale';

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
  private readonly _i18n = inject(I18nService);

  public title = 'esr-valorant';

  public readonly theme = signal<Theme>(initialTheme());

  /**
   * Seletor de idioma **do modo standalone**, pelo mesmo motivo do botão de
   * tema: federado, quem manda no idioma é o Host (regra 9) e este componente
   * não entra no bundle que ele carrega. Rodando sozinho não há topbar, e sem
   * isto não haveria como conferir `es` sem mexer no `localStorage` à mão.
   */
  public readonly locales = LOCALES;
  public readonly locale = this._i18n.locale;
  public readonly t = this._i18n.t;

  constructor() {
    this._apply(this.theme());
  }

  public setLocale(event: Event): void {
    this._i18n.setLocale((event.target as HTMLSelectElement).value);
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
 * Semente do tema rodando sozinho: **escuro**.
 *
 * O Design System de referência é escuro, e abrir claro faria toda conferência
 * visual começar com um clique no botão. Quem prefere claro continua a um
 * clique de distância, e **federado isto não existe**: lá quem manda é o Host,
 * por `state.theme()`.
 *
 * Deixou de ler `prefers-color-scheme` por isso — e não por desprezo à
 * preferência do sistema: era a única leitura dela no remote, e um detector de
 * tema que discorda do Host é justamente o que o contrato proíbe.
 */
function initialTheme(): Theme {
  return 'dark';
}
