import { z } from 'zod';

/**
 * Schemas da `valorant-api.com`. **A fronteira entre a API pública e a tela.**
 *
 * Zod aqui, e não as guardas à mão de `shared/utils/guards.ts`, porque esta é
 * a primeira origem que não controlamos: fixture mente por engano de quem
 * edita, API de terceiro muda sem avisar e volta `null` onde ontem vinha URL.
 * O `CLAUDE.md` já previa reabrir a decisão quando a camada de API existisse —
 * é esta. Os adapters internos continuam à mão: eles validam dado nosso.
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

const mediaUrl = z.string().refine(isOfficialMedia, {
  message: `imagem fora de ${ MEDIA_ORIGIN }`,
});

/** Campo de imagem que a API às vezes manda nulo — agente sem retrato existe. */
const optionalMediaUrl = mediaUrl.nullable().catch(null);

const uuid = z.string().min(1);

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
  uuid,
  displayName: z.string().min(1),
  displayIcon: mediaUrl,
  fullPortrait: optionalMediaUrl,
  role: z
    .object({ displayName: z.string().min(1) })
    .nullable()
    .catch(null),
});

export const MapSchema = z.object({
  uuid,
  displayName: z.string().min(1),
  splash: mediaUrl,
  listViewIcon: optionalMediaUrl,
  displayIcon: optionalMediaUrl,
});

/**
 * Tier competitivo. A cor vem como `RRGGBBAA` **sem** `#` — a conversão para
 * CSS acontece no serviço, não aqui: schema valida forma, não formata.
 */
export const TierSchema = z.object({
  tier: z.number().int(),
  tierName: z.string().min(1),
  divisionName: z.string().min(1),
  color: z.string().regex(/^[0-9a-fA-F]{6,8}$/),
  smallIcon: optionalMediaUrl,
  largeIcon: optionalMediaUrl,
});

export const TierEpisodeSchema = z.object({
  uuid,
  assetObjectName: z.string().optional(),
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
  savedAt: z.number().int().nonnegative(),
  agents: z.array(
    z.object({
      uuid,
      name: z.string().min(1),
      icon: mediaUrl,
      portrait: mediaUrl.nullable(),
      role: z.string(),
    })
  ),
  maps: z.array(
    z.object({
      uuid,
      name: z.string().min(1),
      splash: mediaUrl,
      icon: mediaUrl.nullable(),
    })
  ),
  tiers: z.array(
    z.object({
      tier: z.number().int(),
      name: z.string().min(1),
      division: z.string(),
      color: z.string(),
      icon: mediaUrl.nullable(),
    })
  ),
});

export type ValorantAssetsCache = z.infer<typeof CacheSchema>;
