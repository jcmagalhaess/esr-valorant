import { TestBed } from '@angular/core/testing';
import { ClockService } from './clock.service';

describe('ClockService', () => {
  let clock: ClockService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    clock = TestBed.inject(ClockService);
  });

  it('começa com uma hora, em vez de null', () => {
    expect(clock.now() instanceof Date).toBeTrue();
  });

  it('aceita hora de fora — a emenda para o state.now() do Host', () => {
    const quando = new Date('2026-01-01T12:00:00Z');

    clock.set(quando);

    expect(clock.now()).toBe(quando);
  });

  it('é singleton: todos os contadores leem o mesmo relógio', () => {
    // Dois serviços seriam dois tempos, e a mesma partida mostraria segundos
    // diferentes em dois lugares da tela.
    expect(TestBed.inject(ClockService)).toBe(clock);
  });

  it('começa no fuso do Host, e não no do dispositivo', () => {
    // Se isto virar `resolvedOptions().timeZone`, o remote passa a escolher o
    // próprio fuso — e a hora daqui discorda da topbar do Host.
    expect(clock.timezone()).toBe('America/Fortaleza');
  });

  it('aceita fuso de fora — a emenda para o state.timezone() do Host', () => {
    clock.setTimezone('Europe/Lisbon');

    expect(clock.timezone()).toBe('Europe/Lisbon');
  });

  it('ignora fuso que o Intl não conhece, mantendo o anterior', () => {
    // Aceitá-lo faria cada data da tela cair no fallback do formatador e
    // voltar, calada, para o fuso do dispositivo.
    clock.setTimezone('Europe/Lisbon');
    clock.setTimezone('Nao/Existe');

    expect(clock.timezone()).toBe('Europe/Lisbon');
  });

  it('anda sozinho a cada segundo', (done) => {
    const antes = new Date('2020-01-01T00:00:00Z');
    clock.set(antes);

    setTimeout(() => {
      expect(clock.now().getTime()).toBeGreaterThan(antes.getTime());
      done();
    }, 1_100);
  });
});
