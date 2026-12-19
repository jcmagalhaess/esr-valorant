import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ShellStateService } from '../state/shell-state.service';
import { FilterBarComponent } from './filter-bar.component';

describe('FilterBarComponent', () => {
  let fixture: ComponentFixture<FilterBarComponent>;
  let shell: ShellStateService;
  let el: HTMLElement;

  const input = () => el.querySelector<HTMLInputElement>('.filter-bar__input')!;
  const clear = () => el.querySelector<HTMLButtonElement>('.filter-bar__clear')!;

  const type = (value: string) => {
    input().value = value;
    input().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FilterBarComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(FilterBarComponent);
    shell = TestBed.inject(ShellStateService);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('mostra o badge do jogo ativo', () => {
    expect(el.querySelector('.filter-bar__badge')?.textContent?.trim()).toBe('Valorant');
  });

  it('publica a busca no estado do shell', () => {
    type('aspas');

    expect(shell.searchQuery()).toBe('aspas');
  });

  it('nasce com "Limpar filtros" desabilitado', () => {
    expect(clear().disabled).toBeTrue();
  });

  it('habilita "Limpar filtros" quando há busca', () => {
    type('LOUD');

    expect(clear().disabled).toBeFalse();
  });

  it('habilita "Limpar filtros" quando só há liga marcada', () => {
    shell.toggleLeague('vct-emea');
    fixture.detectChanges();

    expect(clear().disabled).toBeFalse();
  });

  it('limpa busca e ligas, e volta a desabilitar', () => {
    type('aspas');
    shell.toggleLeague('masters');
    fixture.detectChanges();

    clear().click();
    fixture.detectChanges();

    expect(shell.searchQuery()).toBe('');
    expect(shell.leagues()).toEqual([]);
    expect(input().value).toBe('');
    expect(clear().disabled).toBeTrue();
  });
});
