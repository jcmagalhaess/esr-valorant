import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AvatarComponent } from './avatar.component';

describe('AvatarComponent', () => {
  let fixture: ComponentFixture<AvatarComponent>;
  let el: HTMLElement;

  const build = (src: string, label: string) => {
    fixture = TestBed.createComponent(AvatarComponent);
    fixture.componentRef.setInput('src', src);
    fixture.componentRef.setInput('label', label);
    fixture.detectChanges();
    el = fixture.nativeElement;
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AvatarComponent],
    }).compileComponents();
  });

  it('mostra a imagem quando há src', () => {
    build('https://exemplo.test/jett.png', 'aspas');

    expect(el.querySelector('img')).toBeTruthy();
    expect(el.querySelector('.avatar__initials')).toBeNull();
  });

  it('cai nas iniciais quando a imagem falha', () => {
    build('https://exemplo.test/nao-existe.png', 'aspas');

    el.querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('.avatar__initials')?.textContent?.trim()).toBe('AS');
  });

  it('vai direto para as iniciais com src vazio', () => {
    // `assetUrl` devolve string vazia quando recusa um nome inseguro — este é
    // o caminho que impede uma URL torta de chegar ao `[src]`.
    build('', 'Team Liquid Brazil');

    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('.avatar__initials')?.textContent?.trim()).toBe('TE');
  });

  it('mantém nome acessível mesmo caindo no fallback', () => {
    build('', 'LEVIATÁN');

    expect(fixture.nativeElement.getAttribute('role')).toBe('img');
    expect(fixture.nativeElement.getAttribute('aria-label')).toBe('LEVIATÁN');
  });

  it('ignora pontuação ao montar as iniciais', () => {
    build('', '100 Thieves');

    expect(el.querySelector('.avatar__initials')?.textContent?.trim()).toBe('10');
  });
});
