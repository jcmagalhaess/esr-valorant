import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { eventLogo, teamLogo } from '../../../../shared/configs/assets.config';
import { CountdownComponent } from '../../components/countdown/countdown.component';
import { MATCHES } from '../../data/schedule.fixture';
import { filterMatches, IMatch } from '../../models/match.model';

@Component({
  selector: 'app-view-matches',
  standalone: true,
  imports: [CountdownComponent],
  templateUrl: './view-matches.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './view-matches.component.scss',
})
export class ViewMatchesComponent {
  private readonly _route = inject(ActivatedRoute);

  private readonly _filter = toSignal(this._route.paramMap, {
    initialValue: this._route.snapshot.paramMap,
  });

  public readonly matches = computed<IMatch[]>(() =>
    filterMatches(MATCHES, this._filter().get('filter') ?? 'all')
  );

  public readonly teamLogo = teamLogo;
  public readonly eventLogo = eventLogo;

  public hour(date: string): string {
    return new Date(date).toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  }

  public day(date: string): string {
    return new Date(date).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'long',
    });
  }
}
