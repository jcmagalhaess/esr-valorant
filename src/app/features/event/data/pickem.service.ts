import { Injectable } from '@angular/core';
import { IEventDetail, PickemPicks, sanitizePicks } from '../../../shared/models/event.model';
import { asId } from '../../../shared/utils/guards';

/**
 * Prefixo de chave com namespace, e não um `picks` solto.
 *
 * Federado, o documento é o **Host**: o `localStorage` é um só, compartilhado
 * com a casca e com os outros remotes do portal (cs2, lol, r6). Uma chave
 * genérica faria o Pick'em de Valorant sobrescrever o de CS2 — e o palpite de
 * uma chave de 8 viraria o palpite de outra, sem erro nenhum na tela. O `<id>`
 * do evento no fim fecha o mesmo problema entre dois torneios do próprio jogo.
 */
const KEY_PREFIX = 'esr:valorant:pickem:';

/**
 * Onde o palpite do Pick'em sobrevive ao refresh.
 *
 * **Toda leitura passa por `sanitizePicks`.** Não é desconfiança do nosso
 * código: `localStorage` é escrita livre para qualquer script da página — o
 * Host, os outros remotes, uma extensão, o console aberto do próprio usuário.
 * O que volta de lá é entrada externa, igual a uma resposta de API, e sem o
 * filtro um valor forjado viraria `[src]` de imagem, rótulo de time ou acerto
 * no placar.
 *
 * A trava de prazo (`isPickable`) é regra de **interface**, não de
 * integridade: o estado do bracket e o relógio vêm do cliente, e nada impede
 * de editar o `localStorage` com o resultado na mão. Quem recusa palpite em
 * partida já decidida é o servidor, quando existir; o que esta camada evita é
 * o caso honesto — a aba aberta desde ontem — e a bagunça entre jogos.
 */
@Injectable({ providedIn: 'root' })
export class PickemService {
  /**
   * `{}` em qualquer situação ruim: sem chave, storage bloqueado, JSON
   * corrompido ou palpite que não casa mais com o bracket. Um Pick'em vazio é
   * um estado válido da tela; uma exceção aqui derrubaria a aba inteira por
   * causa de uma string quebrada.
   */
  public load(event: IEventDetail): PickemPicks {
    const raw = this._read(this._key(event.id));

    if (raw === null) return {};

    let parsed: unknown;

    try {
      parsed = JSON.parse(raw);
    } catch {
      return {};
    }

    return sanitizePicks(event, this._asPicks(parsed));
  }

  /** `false` quando não deu para gravar — a tela avisa em vez de mentir "salvo". */
  public save(event: IEventDetail, picks: PickemPicks): boolean {
    try {
      // Sanitiza também na escrita: assim a chave nunca guarda palpite órfão,
      // e o que está no disco já é o que a próxima leitura aceitaria.
      localStorage.setItem(this._key(event.id), JSON.stringify(sanitizePicks(event, picks)));

      return true;
    } catch {
      // `setItem` lança no modo privado do Safari e quando a cota estoura.
      // Perder um palpite é chato; derrubar a aba por causa disso é pior.
      return false;
    }
  }

  private _key(eventId: string): string {
    return `${ KEY_PREFIX }${ eventId }`;
  }

  /** O próprio `getItem` lança quando o navegador bloqueia storage de terceiros. */
  private _read(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  /**
   * `JSON.parse` devolve `any` — array, número, `null` ou objeto aninhado.
   * Esta passagem garante que `sanitizePicks` receba o formato que ela espera,
   * em vez de iterar sobre os índices de uma string.
   *
   * A chave passa por `asId` porque todo id de confronto tem a forma fechada
   * `^[a-z0-9][a-z0-9-]*$` — o que recusa `__proto__` por construção, em vez de
   * confiar no acaso de atribuir uma string a ele ser inofensivo.
   */
  private _asPicks(value: unknown): PickemPicks {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};

    const picks: Record<string, string> = {};

    for (const [key, pick] of Object.entries(value)) {
      if (typeof pick === 'string' && asId(key) !== null) picks[key] = pick;
    }

    return picks;
  }
}
