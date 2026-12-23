import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { CatalogService } from '../../../../core/data/catalog.service';
import { ALL_TEAM_DETAILS } from '../../../../core/data/teams.fixture';
import { I18nService } from '../../../../core/i18n/i18n.service';
import { ShellStateService } from '../../../../core/state/shell-state.service';
import { AgentAvatarComponent } from '../../../../shared/components/agent-avatar/agent-avatar.component';
import { AvatarComponent } from '../../../../shared/components/avatar/avatar.component';
import { teamLogo } from '../../../../shared/configs/assets.config';
import {
  ILineAverages,
  IRosterSlot,
  ITeamDetail,
  ITeamSplit,
  lineAverages,
  resolveSplit,
} from '../../../../shared/models/team.model';
import {
  formatDecimal,
  formatInteger,
  formatPercent,
} from '../../../../shared/utils/format-number';
import { clamp } from '../../../../shared/utils/guards';

/** O que a tela guarda de cada coluna: o time e o recorte pedidos. */
interface ILineRef {
  teamId: string;
  /** `null` abre o recorte mais recente — mesma política de `resolveSplit`. */
  splitId: string | null;
}

/** Uma coluna já resolvida contra o catálogo. */
interface ILine {
  team: ITeamDetail;
  split: ITeamSplit;
  averages: ILineAverages;
}

export type LineSide = 'a' | 'b';

/** Uma coluna como o template a consome: qual lado é, como se chama e o que tem dentro. */
interface IColumn {
  side: LineSide;
  name: string;
  /** `null` enquanto o id pedido não resolve — a coluna mostra o convite, não um buraco. */
  line: ILine | null;
}

/** Uma linha do comparativo: o mesmo número nas duas lines, lado a lado. */
export interface ICompareBar {
  key: keyof ILineAverages;
  /** Já traduzido: o `aria-label` do trilho o costura com o valor. */
  label: string;
  /** Já formatado — o template não decide casas decimais. */
  valueA: string;
  valueB: string;
  /** 0 a 100, direto para `width: %`. */
  fillA: number;
  fillB: number;
  /** Qual lado está na frente. `null` em empate, que acontece e não é erro. */
  better: LineSide | null;
}

interface IMetric {
  key: keyof ILineAverages;
  /** Chave do dicionário: a lista é constante de módulo, avaliada uma vez. */
  labelKey: string;
  /** Piso e teto da faixa competitiva, não do valor possível. */
  min: number;
  max: number;
  format: (value: number, locale: string) => string;
}

/**
 * As quatro perguntas que a comparação responde.
 *
 * Mesma lógica de escala das barras do perfil: uma barra de 0 ao máximo
 * teórico deixaria as duas lines empatadas em cima de 60% de largura e não
 * mostraria diferença nenhuma. O piso é o que uma line fraca entrega, o teto é
 * o que uma line de título entrega, e a largura inteira fica para a diferença
 * que interessa.
 */
const METRICS: readonly IMetric[] = [
  {
    key: 'winRate',
    labelKey: 'glossary.winRate',
    min: 30,
    max: 90,
    format: (v, locale) => formatPercent(v, locale),
  },
  {
    key: 'rating',
    labelKey: 'glossary.rating',
    min: 0.7,
    max: 1.4,
    format: (v, locale) => formatDecimal(v, locale),
  },
  {
    key: 'acs',
    labelKey: 'compare.metrics.acs',
    min: 140,
    max: 280,
    format: (v, locale) => formatInteger(Math.round(v), locale),
  },
  {
    key: 'kd',
    labelKey: 'compare.metrics.kd',
    min: 0.7,
    max: 1.5,
    format: (v, locale) => formatDecimal(v, locale),
  },
];

/**
 * O time que a tela abre quando ninguém pediu nada.
 *
 * Um time com dois recortes no fixture e logo em `assets/img/teams`: a tela de
 * comparação precisa demonstrar a si mesma, e abrir vazia pedindo que o
 * visitante descubra sozinho o caminho do perfil de time era um beco.
 */
const DEFAULT_TEAM_ID = 'loud-gc';

/**
 * Comparação de lines, também o destino do botão "Comparar lines" do perfil de
 * time.
 *
 * Duas colunas no máximo. Comparar três elencos lado a lado não cabe na
 * largura útil sem virar rolagem horizontal, e a pergunta que a tela responde
 * — "o que mudou entre estas duas lines" — é binária por natureza.
 *
 * A URL **semeia** o estado, e não o governa: `?teams=…&split=…` é o que o
 * perfil de time manda ao abrir a tela, e é o que se manda por link. A partir
 * daí os dois seletores mandam, porque fazer cada troca de dropdown empurrar
 * uma entrada no histórico do Host encheria o botão "voltar" de passos que
 * ninguém quer desfazer. Parâmetro é entrada não confiável, então todo id
 * passa pelo catálogo antes de virar coluna.
 */
@Component({
  selector: 'app-compare',
  standalone: true,
  imports: [AvatarComponent, AgentAvatarComponent],
  templateUrl: './compare.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './compare.component.scss',
})
export class CompareComponent {
  private readonly _route = inject(ActivatedRoute);
  private readonly _router = inject(Router);
  private readonly _catalog = inject(CatalogService);
  private readonly _shell = inject(ShellStateService);
  private readonly _i18n = inject(I18nService);

  public readonly t = this._i18n.t;

  private readonly _params = toSignal(this._route.queryParamMap, {
    initialValue: this._route.snapshot.queryParamMap,
  });

  /**
   * `linkedSignal`, e não `signal`: a escolha do dropdown vale até a URL mudar.
   *
   * Com um signal comum, voltar para esta tela por um link novo manteria a
   * line escolhida na visita anterior; com um `computed`, o dropdown não
   * guardaria escolha nenhuma.
   */
  private readonly _refA = linkedSignal<ParamMap, ILineRef>({
    source: this._params,
    computation: (params) => this._fromUrl(params, 0) ?? this._defaultRef(),
  });

  private readonly _refB = linkedSignal<ParamMap, ILineRef>({
    source: this._params,
    computation: (params) =>
      this._fromUrl(params, 1) ?? this._otherSplitOf(this._fromUrl(params, 0) ?? this._defaultRef()),
  });

  public readonly teamLogo = teamLogo;

  /** Todo time conhecido, para os dois seletores de time. */
  public readonly options = ALL_TEAM_DETAILS;

  public readonly lineA = computed(() => this._resolve(this._refA()));
  public readonly lineB = computed(() => this._resolve(this._refB()));

  /** As duas colunas, para o template desenhar o mesmo bloco duas vezes. */
  public readonly columns = computed<readonly IColumn[]>(() => [
    { side: 'a', name: this.t('glossary.lineA'), line: this.lineA() },
    { side: 'b', name: this.t('glossary.lineB'), line: this.lineB() },
  ]);

  /**
   * Só com o catálogo vazio, que não acontece hoje.
   *
   * Continua desenhado porque o dia em que os times vierem de rede, uma API
   * fora do ar cai exatamente aqui — e o estado vazio é melhor que duas
   * colunas em branco sem explicação.
   */
  public readonly empty = computed(() => this.lineA() === null && this.lineB() === null);

  public readonly bars = computed<ICompareBar[]>(() => {
    const a = this.lineA();
    const b = this.lineB();

    if (a === null || b === null) return [];

    const locale = this._i18n.intlLocale();

    return METRICS.map((metric) => {
      const valueA = a.averages[metric.key];
      const valueB = b.averages[metric.key];

      return {
        key: metric.key,
        label: this.t(metric.labelKey),
        valueA: metric.format(valueA, locale),
        valueB: metric.format(valueB, locale),
        fillA: this._fill(metric, valueA),
        fillB: this._fill(metric, valueB),
        // Maior é melhor nas quatro: win rate, rating, ACS e K/D. Se um dia
        // entrar uma métrica invertida (DPR), ela ganha a marca `inverted` da
        // mesma forma que em `stats.model` — e não um `if` no template.
        better: valueA === valueB ? null : valueA > valueB ? 'a' : 'b',
      };
    });
  });

  public rating(slot: IRosterSlot): string {
    return formatDecimal(slot.rating, this._i18n.intlLocale());
  }

  public acs(value: number): string {
    return formatInteger(value, this._i18n.intlLocale());
  }

  public winRate(value: number): string {
    return formatPercent(value, this._i18n.intlLocale());
  }

  /** Troca o time de uma coluna. O recorte volta para o mais recente dele. */
  public setTeam(side: LineSide, id: string): void {
    // Id fora do catálogo é ignorado em vez de esvaziar a coluna: a tela
    // degrada, mesma política do `:filter` desconhecido.
    if (this._catalog.team(id) === null) return;

    this._refFor(side).set({ teamId: id, splitId: null });
  }

  public setSplit(side: LineSide, splitId: string): void {
    const current = this._refFor(side)();
    const team = this._catalog.team(current.teamId);

    if (team === null || !team.splits.some((split) => split.id === splitId)) return;

    this._refFor(side).set({ ...current, splitId });
  }

  public openTeam(id: string): void {
    this._shell.openTeamProfile(id);
  }

  /** Relativo: `..` sobe de `compare` para a raiz do remote, e de lá para a agenda. */
  public backToSchedule(): void {
    void this._router.navigate(['..', 'schedule'], { relativeTo: this._route });
  }

  private _refFor(side: LineSide) {
    return side === 'a' ? this._refA : this._refB;
  }

  /**
   * A coluna pedida na URL, se houver.
   *
   * `?teams=a,b` com `split` valendo para a primeira — é a forma que o perfil
   * de time monta ao mandar só o time dele. O `slice` é teto antes de qualquer
   * trabalho: `?teams=` com mil ids faria mil buscas no catálogo antes de
   * alguém adiantar alguma coisa.
   */
  private _fromUrl(params: ParamMap, index: number): ILineRef | null {
    const ids = (params.get('teams') ?? '')
      .split(',')
      .slice(0, 2)
      .map((id) => id.trim())
      .filter((id) => id.length > 0);

    const teamId = ids[index];

    if (teamId === undefined || this._catalog.team(teamId) === null) return null;

    return { teamId, splitId: index === 0 ? params.get('split') : null };
  }

  /** A coluna A quando ninguém pediu nada: o time padrão no recorte mais recente. */
  private _defaultRef(): ILineRef {
    const team = this._catalog.team(DEFAULT_TEAM_ID) ?? this.options[0] ?? null;

    return { teamId: team?.id ?? DEFAULT_TEAM_ID, splitId: null };
  }

  /**
   * A coluna B: **o outro recorte do mesmo time** da coluna A.
   *
   * Quem clicou em "Comparar lines" no perfil da LOUD quer ver a LOUD de
   * antes, não um time sorteado — e, sem ninguém pedindo nada, é o que faz a
   * tela abrir demonstrando a si mesma em vez de repetir a mesma line duas
   * vezes. Time com um recorte só repete, que é honesto: não há outro.
   */
  private _otherSplitOf(ref: ILineRef): ILineRef {
    const team = this._catalog.team(ref.teamId);

    if (team === null) return ref;

    const taken = resolveSplit(team, ref.splitId);
    const other = team.splits.find((split) => split.id !== taken?.id) ?? taken;

    return { teamId: team.id, splitId: other?.id ?? null };
  }

  private _resolve(ref: ILineRef): ILine | null {
    // O catálogo só resolve id conhecido, então um `?teams=../../etc` não vira
    // coluna.
    const team = this._catalog.team(ref.teamId);

    if (team === null) return null;

    const split = resolveSplit(team, ref.splitId);

    return split === null ? null : { team, split, averages: lineAverages(split) };
  }

  /** Valor fora da faixa satura no trilho em vez de vazar dele. */
  private _fill(metric: IMetric, value: number): number {
    const span = metric.max - metric.min;

    return span === 0 ? 0 : clamp((value - metric.min) / span, 0, 1) * 100;
  }
}
