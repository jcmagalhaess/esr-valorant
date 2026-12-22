import * as z from 'zod/mini';

/**
 * Schemas da `valorant-api.com`. **A fronteira entre a API pública e a tela.**
 *
 * Zod aqui, e não as guardas à mão de `shared/utils/guards.ts`, porque esta é
 * a primeira origem que não controlamos: fixture mente por engano de quem
 * edita, API de terceiro muda sem avisar e volta `null` onde ontem vinha URL.
 * O `CLAUDE.md` já previa reabrir a decisão quando a camada de API existisse —
 * é esta. Os adapters internos continuam à mão: eles validam dado nosso.
 *
 * **`zod/mini`, e não `zod`.** Mesma biblioteca e mesma semântica de parse; o
 * que muda é a forma — função em vez de método encadeado (`z.nullable(x)` no
 * lugar de `x.nullable()`), que é o que permite ao bundler descartar o que não
 * se usa. O peso disso num remote federado é a razão: o `zod` completo entrava
 * como módulo compartilhado de 459KB, mais que o dobro do bundle próprio deste
 * remote, para validar três endpoints.
 *
 * Nenhum schema atravessa a fronteira da federação: eles vivem dentro deste
 * remote e validam resposta de rede. É por isso que `zod` pôde ficar fora do
 * `singleton` estrito em `federation.config.mjs`.
 */

/** A CDN oficial. **Nenhuma imagem fora daqui vira `[src]`.** */
export const MEDIA_ORIGIN = 'https://media.valorant-api.com';

/**
 * URL de imagem só é aceita se a **origem** for a CDN oficial.
 *
 * Comparação por `new URL().origin`, e não por `startsWith`: o prefixo aceita
 * credenciais embutidas (`https://media.valorant-api.com@evil.com/x.png`), que
 * o navegador resolve para `evil.com`. URL que nem parseia também é recusada —
 * o `catch` existe porque `new URL` **lança**, e uma exceção aqui derrubaria a
 * validação inteira em vez de descartar um campo.
 */
export function isOfficialMedia(value: string): boolean {
  try {
    return new URL(value).origin === MEDIA_ORIGIN;
  } catch {
    return false;
  }
}

const text = z.string().check(z.minLength(1));

const mediaUrl = z.string().check(
  z.refine(isOfficialMedia, { message: `imagem fora de ${ MEDIA_ORIGIN }` })
);

/**
 * Campo de imagem que a API às vezes manda nulo — agente sem retrato existe.
 *
 * `z.catch` em vez de só `nullable`: URL fora da CDN vira `null` em vez de
 * invalidar o item inteiro. Um retrato ausente é uma falha menor que um agente
 * que some da composição.
 */
const optionalMediaUrl = z.catch(z.nullable(mediaUrl), null);

/**
 * Envelope da API: `{ status, data }`.
 *
 * O `data` fica como `unknown[]` de propósito: cada item é validado **em
 * separado**, logo adiante, para que um agente novo com um campo faltando não
 * leve junto os outros vinte e nove.
 */
export const EnvelopeSchema = z.object({
  status: z.number(),
  data: z.array(z.unknown()),
});

export const AgentSchema = z.object({
  uuid: text,
  displayName: text,
  displayIcon: mediaUrl,
  fullPortrait: optionalMediaUrl,
  role: z.catch(z.nullable(z.object({ displayName: text })), null),
});

export const MapSchema = z.object({
  uuid: text,
  displayName: text,
  splash: mediaUrl,
  listViewIcon: optionalMediaUrl,
  displayIcon: optionalMediaUrl,
});

/**
 * Tier competitivo. A cor vem como `RRGGBBAA` **sem** `#` — a conversão para
 * CSS acontece no serviço, não aqui: schema valida forma, não formata.
 */
export const TierSchema = z.object({
  tier: z.int(),
  tierName: text,
  divisionName: text,
  color: z.string().check(z.regex(/^[0-9a-fA-F]{6,8}$/)),
  smallIcon: optionalMediaUrl,
  largeIcon: optionalMediaUrl,
});

export const TierEpisodeSchema = z.object({
  uuid: text,
  tiers: z.array(z.unknown()),
});

/** O que a aplicação usa de um agente — já sem os campos que ela não desenha. */
export interface IAgentAsset {
  uuid: string;
  name: string;
  icon: string;
  portrait: string | null;
  role: string;
}

export interface IMapAsset {
  uuid: string;
  name: string;
  splash: string;
  icon: string | null;
}

export interface ITierAsset {
  tier: number;
  name: string;
  division: string;
  /** Já em `#RRGGBB`, pronto para CSS. */
  color: string;
  icon: string | null;
}

/**
 * O que vai para o `localStorage`.
 *
 * Validado na **leitura**, e não só na escrita: federado, o `localStorage` é o
 * **do Host** e aceita escrita de qualquer script da página. Sem revalidar, um
 * cache forjado viraria `[src]` de imagem — que é exatamente o que
 * `isOfficialMedia` existe para impedir.
 */
export const CacheSchema = z.object({
  savedAt: z.int().check(z.nonnegative()),
  agents: z.array(
    z.object({
      uuid: text,
      name: text,
      icon: mediaUrl,
      portrait: z.nullable(mediaUrl),
      role: z.string(),
    })
  ),
  maps: z.array(
    z.object({
      uuid: text,
      name: text,
      splash: mediaUrl,
      icon: z.nullable(mediaUrl),
    })
  ),
  tiers: z.array(
    z.object({
      tier: z.int(),
      name: text,
      division: z.string(),
      color: z.string(),
      icon: z.nullable(mediaUrl),
    })
  ),
});

export type ValorantAssetsCache = z.infer<typeof CacheSchema>;
