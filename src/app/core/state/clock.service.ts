import { DestroyRef, inject, Injectable, signal } from '@angular/core';

const SECOND = 1_000;

/**
 * Espelha `DEFAULT_TIMEZONE` do `@esr/host-contract`. Repetido como literal
 * porque o pacote ainda não é dependência deste remote; quando for, importe a
 * constante e apague esta.
 *
 * É o fuso do **Host**, e não o do dispositivo, de propósito: pelo contrato o
 * remote nunca escolhe o seu. Usar `Intl...resolvedOptions().timeZone` daria
 * uma hora que parece certa rodando sozinho e passa a discordar da topbar
 * assim que o remote é federado — o pior tipo de bug, porque só aparece
 * acoplado.
 */
const DEFAULT_TIMEZONE = 'America/Fortaleza';

/** Um fuso que o `Intl` não conhece derruba toda formatação de data da tela. */
function isValidTimezone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: value });

    return true;
  } catch {
    return false;
  }
}

/**
 * O relógio do remote. **Um só**, para a árvore inteira.
 *
 * Pelo contrato com o Host, a hora vem de `state.now()` e o remote não chama
 * `new Date()` por conta própria: dois relógios na mesma tela divergem, e o do
 * remote não saberia do fallback para o relógio do dispositivo que o Host
 * sinaliza na UI. Como `@esr/host-contract` ainda não é dependência daqui, o
 * tick é local — mas concentrado neste serviço, que é a emenda: quando o
 * contrato entrar, `set()` passa a ser alimentado por `state.now()` e o
 * `setInterval` abaixo some. Nenhum componente muda.
 *
 * É por isso que nenhum countdown cria timer próprio. Cinco cards na tela com
 * cinco intervalos de um segundo não só desperdiçam trabalho: eles tiquetaqueam
 * em instantes diferentes, e a mesma partida mostra segundos distintos em dois
 * lugares.
 */
@Injectable({ providedIn: 'root' })
export class ClockService {
  private readonly _now = signal(new Date());
  private readonly _timezone = signal(DEFAULT_TIMEZONE);

  public readonly now = this._now.asReadonly();

  /** IANA. Par do `now()`: hora sem fuso é meia resposta. */
  public readonly timezone = this._timezone.asReadonly();

  private _interval: ReturnType<typeof setInterval> | null = null;

  constructor() {
    const destroyRef = inject(DestroyRef);

    this._start();

    // Aba em segundo plano não precisa de tick: o navegador já estrangula o
    // intervalo, e o que volta é um relógio atrasado. Melhor parar e acertar
    // de uma vez na volta — senão o countdown reaparece com o valor de quando
    // a aba foi escondida e "anda" até alcançar o tempo real.
    const onVisibility = () => (document.hidden ? this._stop() : this._start());

    document.addEventListener('visibilitychange', onVisibility);

    destroyRef.onDestroy(() => {
      document.removeEventListener('visibilitychange', onVisibility);
      this._stop();
    });
  }

  /**
   * Entrada única de hora externa.
   *
   * Hoje usada pelo tick interno e pelos testes; quando o contrato chegar, é
   * por aqui que `state.now()` do Host passa a alimentar o remote.
   */
  public set(now: Date): void {
    this._now.set(now);
  }

  /**
   * Entrada única de fuso, mesma emenda: amanhã é `state.timezone()` do Host
   * que chama aqui.
   *
   * Valor que o `Intl` não reconhece é **ignorado**, e o fuso anterior
   * permanece. Aceitá-lo faria cada data da tela cair no `catch` do formatador
   * e voltar, silenciosamente, para o fuso do dispositivo — que é exatamente o
   * bug que este serviço existe para fechar.
   */
  public setTimezone(timezone: string): void {
    if (!isValidTimezone(timezone)) return;

    this._timezone.set(timezone);
  }

  private _start(): void {
    if (this._interval !== null) return;

    this.set(new Date());
    this._interval = setInterval(() => this.set(new Date()), SECOND);
  }

  private _stop(): void {
    if (this._interval === null) return;

    clearInterval(this._interval);
    this._interval = null;
  }
}
