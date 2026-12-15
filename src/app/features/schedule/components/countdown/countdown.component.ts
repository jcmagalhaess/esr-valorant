import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  OnInit,
  signal,
} from '@angular/core';

type CountdownMode = 'days-hours' | 'hours-minutes' | 'minutes' | 'done';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

@Component({
  selector: 'app-countdown',
  standalone: true,
  imports: [],
  templateUrl: './countdown.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './countdown.component.scss'
})
export class CountdownComponent implements OnInit {
  private readonly _destroyRef = inject(DestroyRef);

  public readonly targetDate = input.required<string>();

  private readonly _remaining = signal<number>(0);

  public readonly days = computed(() => Math.floor(this._remaining() / DAY));
  public readonly hours = computed(() =>
    this._remaining() > DAY
      ? Math.floor((this._remaining() % DAY) / HOUR)
      : Math.floor(this._remaining() / HOUR)
  );
  public readonly minutes = computed(() =>
    this._remaining() > HOUR
      ? Math.floor((this._remaining() % HOUR) / MINUTE)
      : Math.floor(this._remaining() / MINUTE)
  );

  public readonly mode = computed<CountdownMode>(() => {
    const remaining = this._remaining();

    if (remaining <= 0) return 'done';
    if (remaining > DAY) return 'days-hours';
    if (remaining > HOUR) return 'hours-minutes';

    return 'minutes';
  });

  public ngOnInit(): void {
    // Primeiro valor imediato, depois de minuto em minuto. O original tentava
    // isso variando o delay do setInterval, que é fixado na montagem: o delay
    // ficava em 0 e o callback rodava em laço quente em vez de a cada minuto.
    this._tick();

    const interval = setInterval(() => this._tick(), MINUTE);
    this._destroyRef.onDestroy(() => clearInterval(interval));
  }

  private _tick(): void {
    const remaining = new Date(this.targetDate()).getTime() - Date.now();

    this._remaining.set(Math.max(remaining, 0));
  }
}
