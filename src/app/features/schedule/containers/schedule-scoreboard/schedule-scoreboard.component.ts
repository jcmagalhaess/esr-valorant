import { ChangeDetectionStrategy, Component } from '@angular/core';

interface IMatchTeam {
  name: string;
  logo: string;
  score: number;
}

interface IMatch {
  hour: string;
  date: string;
  format: string;
  home: IMatchTeam;
  away: IMatchTeam;
  /** Lado destacado na linha. `null` enquanto a partida não tem resultado. */
  winner: 'home' | 'away' | null;
}

@Component({
  selector: 'app-schedule-scoreboard',
  imports: [],
  standalone: true,
  templateUrl: './schedule-scoreboard.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './schedule-scoreboard.component.scss'
})
export class ScheduleScoreboardComponent {
  public readonly league = { name: 'VCT Americas', logo: 'vct-americas' };

  // Fixo por enquanto: ainda não há fonte de dados de partidas. As quatro
  // abas de Schedule apontam todas para cá, então o filtro por estado ainda
  // não existe.
  public readonly matches: IMatch[] = [
    {
      hour: '13:50',
      date: '25 mar',
      format: 'BO3',
      home: { name: '2Game Esports', logo: '2game', score: 0 },
      away: { name: 'Evil Geniuses', logo: 'eg', score: 2 },
      winner: 'away',
    },
    {
      hour: '13:50',
      date: '25 mar',
      format: 'BO3',
      home: { name: '2Game Esports', logo: '2game', score: 0 },
      away: { name: 'Evil Geniuses', logo: 'eg', score: 2 },
      winner: 'home',
    },
  ];
}
