import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LEAGUES } from '../../shared/models/league.model';
import { ShellStateService } from '../state/shell-state.service';
import { LeaguesComponent } from './leagues.component';

describe('LeaguesComponent', () => {
  let fixture: ComponentFixture<LeaguesComponent>;
  let shell: ShellStateService;
  let el: HTMLElement;

  const items = () => Array.from(el.querySelectorAll<HTMLButtonElement>('.leagues__item'));

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LeaguesComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(LeaguesComponent);
    shell = TestBed.inject(ShellStateService);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('lista as cinco ligas, na ordem declarada, com a região ao lado', () => {
    // Nome e região são duas informações: a etiqueta da direita diz onde a
    // liga acontece, e "Masters" é global — não dá para derivá-la do nome.
    expect(items().map((item) => item.querySelector('.leagues__label')?.textContent?.trim()))
      .toEqual(LEAGUES.map((league) => league.label));

    expect(items().map((item) => item.querySelector('.leagues__region')?.textContent?.trim()))
      .toEqual(LEAGUES.map((league) => league.region));
  });

  it('marca e desmarca ao clicar', () => {
    items()[0].click();
    fixture.detectChanges();

    expect(shell.leagues()).toEqual(['vct-americas']);
    expect(items()[0].getAttribute('aria-pressed')).toBe('true');

    items()[0].click();
    fixture.detectChanges();

    expect(shell.leagues()).toEqual([]);
    expect(items()[0].getAttribute('aria-pressed')).toBe('false');
  });

  it('acumula mais de uma liga', () => {
    items()[0].click();
    items()[4].click();
    fixture.detectChanges();

    expect(shell.leagues()).toEqual(['vct-americas', 'masters']);
  });

  it('expõe o estado por aria-pressed, e não só por cor', () => {
    // Quem não distingue as duas cores ainda precisa saber qual filtro está
    // ligado — por leitor de tela e pela borda de acento.
    for (const item of items()) {
      expect(item.hasAttribute('aria-pressed')).toBeTrue();
    }
  });
});
