# esr-valorant — Remote (micro frontend de Valorant)

Remote da federação [esports-readers](https://github.com/jcmagalhaess/esports-readers),
carregado em runtime pelo Host. Este repositório é **só o jogo**: agenda, partidas, times,
jogadores, estatísticas, transferências, torneios e Pick'em. Topbar, game rail, sidebar,
busca, tema e fuso são do Host — aqui eles são **lidos**, nunca criados.

- Stack: **Angular 22** + **Native Federation** (`@angular-architects/native-federation`),
  SCSS, signals, Karma + Jasmine. Node **24.x** (`.nvmrc`).
- Deploy: Vercel (`vercel.json`), saída em `dist/esr-valorant/browser`.
- **Não é React.** Onde a literatura de micro frontends fala em *props*, *Error Boundary*,
  *Suspense* ou *import maps*, aqui o equivalente é **injeção de dependência** via
  `ESR_HOST_CONTEXT`, `ErrorHandler` + rota de fallback, `@defer` e o `importMap` que o
  `es-module-shims` monta a partir do `remoteEntry.json`.

## Terminologia (importante)

O briefing original chama este repositório de "Shell". Na federação, **Shell é o Host**.
Para evitar ambiguidade, neste repositório vale:

| Termo | Significa |
| --- | --- |
| **Host** / **Shell** | `esports-readers`, porta 4200 — a casca que carrega este bundle |
| **Remote** | este repositório, `esr-valorant`, porta 4300 |
| "busca do shell" | `state.searchQuery()`, que vem da topbar do **Host** |
| "props do Host" | os signals de `HostState` + os métodos de `HostActions` — não há `@Input()` do Host |

## Comandos

```bash
nvm use && npm ci
npm start          # :4300 — a porta importa, o manifesto de dev do Host procura aqui
npm run build      # produção → dist/esr-valorant/browser
npm test           # Karma + Jasmine
npm audit          # sem script dedicado; rode direto
```

Não há linter configurado. Se algum agente quiser um, isso é um PR próprio, não um efeito
colateral de outra tarefa.

## Mapa do repositório

| Caminho | Papel |
| --- | --- |
| `src/app/app.routes.ts` | **O expose `./Valorant`.** Rotas do jogo. Fonte da verdade da navegação interna |
| `src/main.ts` + `src/bootstrap.ts` | Caminho **standalone apenas**. O Host nunca os executa |
| `src/app/app.config.ts` | Providers do modo standalone. Lugar do dublê de Host em dev |
| `src/app/features/schedule/` | Agenda: container, abas, countdown, fixture, `match.model.ts` |
| `src/app/features/live/` | Live Play: só as séries ao vivo, a primeira já aberta. Reusa `app-match-card` |
| `src/app/features/events/` | Eventos: grade de torneios com filtro por estado |
| `src/app/features/statistics/` | Statistics: tabela de jogadores, ordenável por coluna |
| `src/app/features/ranking/` | Ranking: Global Ranking de times, com variação e elenco clicável |
| `src/app/core/region-filter/`, `src/app/core/spoiler-toggle/` | Os chips de região e o botão Sem Spoilers, num lugar só — quatro telas os usam |
| `src/app/core/data/players.registry.ts` | **A lista única de jogadores** e a aritmética de rating/ADR/KAST. Ranking, perfil, elenco, scoreboard e Statistics leem daqui |
| `src/app/shared/configs/assets.config.ts` | `teamLogo` / `eventLogo` resolvidos por `import.meta.url`; `agentAvatar` é o **fallback local** do serviço de assets |
| `src/app/core/data/valorant-assets.service.ts` | Agentes, mapas e tiers da `valorant-api.com`: cache de 24h **por idioma**, timeout de 5s e fallback |
| `src/app/core/i18n/` | **O idioma.** `I18nService` (`t()`, troca em runtime), `locale.ts` (a lista fechada e as tabelas de tag), `dictionary.ts` (lookup, interpolação, plural) e `glossary.ts` (o que não se traduz) |
| `src/locales/` | `en.json`, `pt-BR.json`, `es.json` — JSON de verdade, não `.ts`: é o que uma ferramenta de tradução consome |
| `src/app/shared/utils/format-date.ts`, `format-number.ts` | Formatação por `Intl` com **idioma e fuso explícitos**, formatadores memoizados |
| `src/app/shared/configs/menu.config.ts` | `MENU_MAIN` (abas do jogo) e `MENU_SCHEDULE` (abas da agenda) — hoje locais; sob o contrato viram `manifest.tabs` |
| `federation.config.mjs` | Exposes, pacotes compartilhados, `denseExternals`, `skip` |
| `vercel.json` | Build, output e o header `Access-Control-Allow-Origin` |

## Rodando **standalone** (dev de uma tela isolada)

```bash
npm start   # http://localhost:4300
```

Sobe `src/main.ts` → `initFederation()` → `bootstrap.ts` → `AppComponent` com `appConfig`.
Não há topbar, rail nem sidebar: a tela aparece sozinha. Isso é esperado.

O que **quebra** standalone, e como resolver: `injectHostContext()` lança quando
`ESR_HOST_CONTEXT` não está provido — e rodando sozinho ele nunca está. A solução é prover o
dublê oficial em `app.config.ts`:

```ts
// src/app/app.config.ts — caminho standalone
import { ESR_HOST_CONTEXT } from '@esr/host-contract';
import { createTestHostContext } from '@esr/host-contract/testing';

providers: [
  { provide: ESR_HOST_CONTEXT, useValue: createTestHostContext({ selectedGame: 'valorant' }).context },
]
```

Isso é seguro porque **`app.config.ts` não está no grafo do Host**: o Host importa
`app.routes.ts`, e `app.routes.ts` não importa `app.config.ts`. O dublê nunca entra no bundle
federado. Inverter essa dependência (rotas importando o config) colocaria um mock de Host em
produção — não faça.

## Rodando **acoplado ao Host**

Dois processos, duas portas:

```bash
# terminal 1 — ../esports-readers
npm start            # :4200

# terminal 2 — aqui
npm start            # :4300
```

O Host resolve este remote pelo manifesto, nunca por URL no código:

```jsonc
// esports-readers/public/federation.manifest.json      (dev)
{ "esr-valorant": "http://localhost:4300/remoteEntry.json" }
// esports-readers/public/federation.manifest.prod.json (prod)
{ "esr-valorant": "https://esr-valorant.vercel.app/remoteEntry.json" }
```

Fluxo: o Host dá `initFederation(manifest)` antes do bootstrap, resolve a rota `/valorant`,
chama `loadRemoteModule('esr-valorant', './Valorant')`, recebe `{ routes }` e monta num
outlet dentro do layout. Daí em diante este remote navega **relativo** ao mount point.

Quatro coisas que só falham acopladas, e que por isso precisam ser testadas acopladas:

1. **Rota absoluta.** `routerLink="/schedule/all"` funciona standalone e navega **para fora**
   do jogo dentro do Host. Toda rota interna é relativa — há spec guardando isso em
   `schedule.component.spec.ts`.
2. **Asset relativo.** `assets/img/x.png` resolve contra a origem do **documento**, que
   federado é o Host — e volta 404. Por isso `assets.config.ts` deriva a base de
   `import.meta.url`. Leia o comentário lá antes de mexer.
3. **CSP do Host.** Os retratos de agente vêm da CDN oficial
   (`media.valorant-api.com`), e não de `public/`: são da Riot, mudam a cada agente novo e
   pesam ~400KB cada. **O Host precisa liberar esse domínio em `img-src`** — standalone não
   há CSP e tudo aparece, federado o navegador recusa em silêncio e a tela cai no fallback
   de iniciais. Logo de time e de torneio continuam locais.
4. **CSS global.** O Host carrega Bootstrap globalmente. Classes como `.container` colidem;
   use nomes prefixados pela feature.

## Contrato Host ↔ Remote

> **Os tipos vivem em `@esr/host-contract`** (`packages/host-contract/` no repositório do
> Host) — essa é a fonte da verdade, não este arquivo. Não copie assinatura para cá:
> duplicata diverge. O que segue são as obrigações **deste lado**.

Host e remote dependem da **mesma versão exata** (`--save-exact`), compartilhada como
singleton no `remoteEntry.json`. Como `federation.config.mjs` usa `fromPackageJson({...})`,
basta o pacote estar em `dependencies` para ser compartilhado.

### Consumindo o contrato

O Host alcança o pacote por **npm workspace** (`packages/host-contract/`). Este repositório é
outro repositório: workspace não atravessa. O pacote precisa estar **publicado** para chegar
aqui — e hoje não está, o que é o que mantém este remote recusado pelo Host.

**O escopo precisa mudar.** O registro npm do GitHub Packages recusa publicação cujo escopo
não seja o da conta dona do repositório. Dono é `jcmagalhaess`, logo `@esr/host-contract` não
é publicável lá; o nome final é `@jcmagalhaess/host-contract`. O `publishConfig` do pacote já
aponta para `npm.pkg.github.com`, então isso é um bug latente **no repositório do Host** — e,
como toda mudança de contrato, se resolve num PR de lá primeiro, nunca daqui. (A alternativa
que preserva `@esr` é publicar no npmjs.com sob uma organização `@esr`, que não existe hoje.)

Ordem, uma vez decidido o nome:

```bash
# 1. no repositório do Host, em PR próprio: renomear o pacote, commitar as
#    mudanças pendentes do contrato e publicar
npm run build:contract
npm publish -w @jcmagalhaess/host-contract   # precisa de PAT com write:packages

# 2. aqui — o .npmrc não é versionado com token; ${NPM_TOKEN} vem do ambiente
#    @jcmagalhaess:registry=https://npm.pkg.github.com
#    //npm.pkg.github.com/:_authToken=${NPM_TOKEN}
npm install --save-exact @jcmagalhaess/host-contract@1.0.0

# 3. Vercel → Settings → Environment Variables → NPM_TOKEN
#    sem isso o `npm ci` do deploy falha ao resolver o escopo privado
```

Sem `--save-exact` o contrato entra com `^`, e um minor divergente entre os dois lados já
basta para o Native Federation deixar de deduplicar: cada lado carrega a própria cópia, os
`InjectionToken` deixam de ser o mesmo objeto, `inject(ESR_HOST_CONTEXT)` devolve `null` —
**sem erro de build**.

### O que este remote deve expor

| Expose | Tipo | Estado |
| --- | --- | --- |
| `./Valorant` | `{ routes: Routes }` | **existe** — `src/app/app.routes.ts` |
| `./manifest` | `{ manifest: RemoteManifest }` | **falta** — sem ele o Host recusa o remote |

`RemoteManifest` = `{ id: 'valorant', contractVersion, title, tabs }`. O Host valida tudo com
`parseRemoteManifest` e **recusa**, não higieniza: `title`/`label` com `<` ou `>` ou com
caracteres bidi (U+202A–U+202E, U+2066–U+2069) derrubam o remote para o fallback do Host.
Manifesto recusado = jogo fora do ar. Os limites estão em `LIMITS` (`titleMaxLength: 48`,
`tabIdMaxLength: 32`, `maxTabs: 12`, …).

### O que o Host injeta

Transporte: **só** o token `ESR_HOST_CONTEXT`, via DI. `HostContext` = `{ contractVersion,
state, actions }`:

- `state`: `selectedGame`, `activeTab`, `theme`, `searchQuery`, `timezone`, `now` — todos
  `Signal<T>` **read-only**.
- `actions`: `setActiveTab`, `navigate`, `reportError`, `track`.

### Regras do contrato, do lado do remote

1. **Sentido único de escrita.** O remote **lê** `HostState` e só muta o Host por
   `HostActions`. Se um dia um `WritableSignal` vazar para cá, não escreva nele — reporte.
2. **Sem canal global.** `window.__ESR_*`, `postMessage` e `CustomEvent` no `document` estão
   proibidos como transporte. Qualquer script da página forja essas mensagens e não há como
   atribuir origem.
3. **Um relógio só.** Formate a partir de `state.now()` e `state.timezone()`. `new Date()` e
   `Date.now()` dentro de componente são bug: duas horas na mesma tela divergem, e o remote
   não sabe do fallback para o relógio do dispositivo que o Host sinaliza.
4. **`activeTab` pertence ao Host.** O remote **pede** (`setActiveTab`); quem escreve na URL
   e no estado é o Host, que recusa `tabId` fora de `manifest.tabs`.
5. **`navigate` é dentro do jogo.** O Host prefixa o segmento. `..`, caminho absoluto e URL
   externa são recusados.
6. **`searchQuery` chega normalizada e é texto puro, nunca HTML.** Tratar como HTML aqui
   anula a normalização do Host.
7. **Versões Angular travadas.** Native Federation só deduplica com versão **exata** nos dois
   lados. Subir `@angular/*` aqui exige subir no Host no mesmo passo — senão este remote
   carrega o próprio `@angular/core`, `inject(ESR_HOST_CONTEXT)` devolve `null` e a DI quebra
   na fronteira **sem erro de build**.
8. **`@angular/animations` fica em `dependencies`** mesmo não sendo importado: o entry point
   de animations do `@angular/platform-browser` resolve `@angular/animations/browser` e o
   build quebra sem ele. Não "limpe" essa dependência.

## Estado atual vs. estado-alvo

Boa parte do que os agentes abaixo governam **ainda não existe**. As seções acima descrevem o
contrato em construção, não o código de hoje.

**Existe hoje:** layout em 2 colunas (sidebar com Play Now / Weekly Ranking / Tournaments /
Leagues, e barra de filtros), agenda com 4 abas por rota
(`all` / `live-now` / `upcoming` / `results`) numa **grade de dois cards por linha**, cada
partida expandindo para a linha inteira com seletor de mapa, composição **por mapa** em
retratos de agente e Destaques (K/D & ACS), carrossel de transferências, countdown,
`AvatarComponent` com fallback, `assets.config.ts`, as **cinco seções do jogo**, as quatro
telas de detalhe navegáveis entre si e os **três idiomas** (`en` / `pt-BR` / `es`) saindo de
dicionário em runtime.

As cinco seções, declaradas em `MENU_MAIN`:

| Seção | Rota | O que é |
| --- | --- | --- |
| Schedule | `schedule` | a agenda, com as 4 sub-abas por estado |
| Live Play | `live` | só `status === 'live'`, a primeira já expandida; **reusa `app-match-card`** |
| Events | `event` | grade de torneios, filtro `Todos`/`Em andamento`/`Em breve`/`Finalizado` |
| Statistics | `stats` | uma linha por jogador, ordenável por Rating 2.1 / ACS / K/D / ADR / KAST |
| Ranking | `ranking` | Global Ranking de times: posição, variação, região, elenco e métricas |

**Quem troca de seção é o Host, e não este remote.** Houve um `val-primary-nav` desenhando
essa lista como fileira de abas; ele saiu. As seções são publicadas pela barra superior do
Host, e duas navegações idênticas na mesma tela deixavam ambíguo quem manda em `activeTab` —
que, pelo contrato, é o Host (regra 4). `MENU_MAIN` fica porque é **ela** que vira
`manifest.tabs` no dia do PR do contrato.

Consequência prática: **rodando sozinho não há como alcançar `live`, `stats` e `ranking` por
clique** — sem topbar do Host, só por URL. A sidebar liga para `event/:id` (um torneio), e
não para `event` (a lista). Isso é esperado, e é a mesma razão de a tela aparecer sem rail
nem sidebar em `npm start`.

`event` é o mesmo segmento da lista e do detalhe (`event/:id`), de propósito: `event/:id`
precisa ser filha do mesmo segmento para o Host marcar a seção enquanto se navega dentro de
um torneio. Com `events` para a lista, abrir um torneio tiraria a marca da seção de onde a
pessoa veio.

**O estado de um torneio é derivado, nunca armazenado** (`eventStatus`, em `event.model.ts`):
gravado na origem ele venceria sozinho — um torneio marcado "em breve" continuaria em breve
durante a final. `endDate` é um **dia**, então o dia inteiro conta, com teste.

**Data sem hora é meia-noite local, e a regra mora em `normalizeIso`**
(`shared/utils/format-date.ts`). `new Date('2026-08-25')` é meia-noite em **UTC**;
`new Date('2026-08-25T00:00')` é local, que é a forma que o resto do remote produz e que uma
agenda de esport publica. A normalização nasceu só no lado da **comparação** (`eventStatus`)
e faltava no da **exibição**: o card escrevia `31 Jul` para um torneio que começa em 01 Aug,
ao lado de um badge que já lia a mesma string como 01 Aug. Uma regra, um lugar —
`event.model.ts` importa de `format-date.ts`, e não tem cópia.

As quatro telas de detalhe:

| Tela | Onde | Forma |
| --- | --- | --- |
| Perfil do Jogador | `core/player-profile/` | modal — prateleira de troféus, 6 barras HLTV, abas Visão Geral / Partidas / Carreira |
| Perfil do Time | `core/team-profile/` | modal — troféus, dropdown Ano/Split, roster strip, info bar, map pool, últimas partidas, `Comparar lines` |
| Match Center | `features/schedule/containers/match-center/` | rota `schedule/match/:id` — placar, veto numerado, scoreboard, H2H |
| Torneio | `features/event/` | rota `event/:id` — info bar + 6 abas: Overview, Matches, Standings, Bracket (upper/lower/final com conectores), Stats e Pick'em |

Jogador e Time são **modal**; Match Center, Torneio e `compare` são **rota**. O critério é
largura: chaveamento e scoreboard não cabem numa camada, perfil cabe. Os modais vivem numa
**pilha** (`ShellStateService`), com só o topo renderizado — dois diálogos deixariam o `Esc`
ambíguo — e botão de voltar; `Esc` fecha a camada inteira.

`compare` (rota `compare`) abre **sempre com duas lines**: sem parâmetro, os dois recortes do
time padrão; vindo de `Comparar lines`, a Line A é o time/split do perfil e a Line B é o outro
recorte do mesmo time. Cada coluna tem seus dois seletores (Time e Ano / Split) e a URL
**semeia** o estado em vez de governá-lo — cada troca de dropdown empurrando uma entrada no
histórico do Host encheria o "voltar" de passos que ninguém quer desfazer.

### Assets oficiais: `ValorantAssetsService`

Retrato de agente, arte de mapa e tiers competitivos vêm da `valorant-api.com` em runtime
(`core/data/valorant-assets.service.ts`). **Nenhuma URL de imagem é montada em componente.**
Quem precisa de um retrato usa `<val-agent-avatar [name]="agent" />`; quem precisa de um
mapa chama `getMapIcon(nome)`.

Três camadas, nesta ordem: cache no `localStorage` (24h, lido no construtor, serve o
primeiro quadro), rede (`fetch` com `AbortController` de 5s) e a tabela local de
`assets.config.ts`. Nenhuma pode derrubar a tela — o pior caso visível é o avatar virar
iniciais.

Cinco regras que valem para qualquer mexida aqui:

1. **Só `https://media.valorant-api.com`.** `isOfficialMedia` compara `new URL().origin`, e
   não `startsWith`: o prefixo aceita `https://media.valorant-api.com@evil.com/x.png`, que o
   navegador resolve para `evil.com`.
2. **O cache é revalidado na leitura.** Federado, o `localStorage` é o do Host e aceita
   escrita de qualquer script da página.
3. **Item inválido some; a resposta continua.** Um agente novo com `displayIcon` nulo não
   pode apagar os outros vinte e nove.
4. **Falhou tudo? Não grava cache.** Carimbar `savedAt` novo num conteúdo velho adiaria a
   próxima tentativa por 24h.
5. **A chave de cache inclui o idioma** (`...:v1:pt-BR`), porque nome de agente e de mapa
   chegam já traduzidos. Com chave única, trocar para espanhol achava o cache de português
   ainda fresco e servia `Ponta de Lança` por até 24h — sem erro nenhum, e sem como forçar a
   atualização a não ser limpando o storage. O `v1` continua sendo a versão do **formato**.
   E quem escreve teste aqui limpa com `clear()`, não `removeItem` de uma chave só: havendo
   uma chave por idioma, a do vizinho atravessa e um caso que espera lista vazia passa a ver
   trinta agentes.

A API é pública e **sem chave** — nenhum segredo entra no bundle, que é leitura pública.

Sobre o `zod`, três decisões que andam juntas e não devem ser desfeitas separadamente:

1. **`zod/mini`**, e não `zod`. Mesma semântica de parse, forma funcional
   (`z.nullable(x)` no lugar de `x.nullable()`) — é ela que deixa o bundler descartar o que
   o schema não usa.
2. **Fora do compartilhamento** (`skip`), com o subpath `zod/mini` listado por extenso:
   `zod` sozinho não o cobre. Nenhum schema atravessa a fronteira, então não há identidade
   a deduplicar; compartilhado com `strictVersion`, uma versão diferente no Host derrubaria
   o remote em runtime.
3. O item (2) é o que faz o (1) valer: **módulo compartilhado é empacotado inteiro, sem
   tree-shaking**. Compartilhado, `zod/mini` saía com 432 KB — quase o mesmo do `zod`
   completo (459 KB). Fora do compartilhamento, o build de produção caiu de **1986 KB para
   1594 KB** no total.

### Idioma: dicionário em runtime, e nada de texto solto no template

Três idiomas — `pt-BR` (padrão), `en` e `es` —, com os dicionários em
`src/locales/*.json` e o motor em `core/i18n/`. Quem precisa de texto chama `t()`:

```ts
protected readonly t = inject(I18nService).t;      // no componente
{{ t('schedule.matches.emptyFiltered') }}          // no template
{{ t('events.teams', { count: 8 }) }}              // plural por Intl.PluralRules
```

**Dicionário em runtime, e não `@angular/localize`.** Um build por idioma daria três
`remoteEntry.json`, três URLs no manifesto do Host e uma troca de idioma que exige recarregar
a página — e recarregar perde a tela aberta, o filtro e o modal em foco. Aqui o idioma é um
signal: o Host troca, as telas recomputam, nada remonta.

**Nenhum pacote de i18n.** Interpolação é um `replace`, plural é `Intl.PluralRules`,
formatação é `Intl.NumberFormat` / `Intl.DateTimeFormat`. Pela lição do `zod`, módulo
compartilhado na federação é empacotado inteiro, sem tree-shaking — 300 KB para resolver
`{count}` não cabe no orçamento deste remote.

Seis coisas que não são óbvias e têm motivo:

1. **O dicionário do `DEFAULT_LOCALE` é estático; os outros dois entram por `import()` com
   caminho literal**, um por idioma, numa tabela fechada. Alguém precisa estar presente no
   primeiro quadro, senão a tela nasce escrevendo chaves. **Os dois andam juntos:** com
   `pt-BR` padrão e `en` estático, a tela nasceria em inglês e trocaria para português um
   quadro depois — pior que a chave crua, porque parece intencional. Trocar o padrão é
   trocar o import, e `i18n.service.spec.ts` guarda isso afirmando `ready()` verdadeiro no
   construtor.
   Template literal (``import(`../../../locales/${ locale }.json`)``) faria o bundler
   empacotar o diretório inteiro no mesmo chunk — matando o lazy — e ainda transformaria o
   nome do idioma em parte de um caminho, que é entrada externa.
2. **Idioma da UI ≠ convenção de data ≠ idioma da API.** São três coisas distintas e duas
   tabelas em `locale.ts`, e confundi-las é o bug: `INTL_LOCALES` manda `en → en-GB` porque
   `en` sozinho resolve para as convenções dos EUA (`Dec 21`, `7:00 PM`) e o remote escreve
   `21 Dec` em 24h, que é a convenção de esports; `API_LANGUAGES` manda `en → en-US` porque
   é o que a `valorant-api.com` aceita.
3. **`t()` é propriedade de instância com arrow function, e não método.** As telas a expõem
   direto ao template, e um método perderia o `this` ao ser passado assim. Ela lê dois
   signals a cada chamada, e é isso que a torna reativa — é também por isso que **não há
   `@Pipe`**: um pipe puro memoiza pelo argumento, devolveria o texto do idioma anterior e só
   mudaria quando a chave mudasse, que é nunca.
4. **O idioma troca antes do dicionário chegar.** Segurar a troca até o `import()` resolver
   congelaria a tela no idioma velho por um quadro de rede. Trocando já, data e número — que
   não dependem de dicionário — acertam na hora, e `t()` serve o idioma estático na janela.
5. **O `localStorage` é entrada não confiável.** Federado ele é o do Host e aceita escrita de
   qualquer script da página, então o idioma guardado passa por `isLocale` antes de qualquer
   uso. É a lista fechada que impede `locale` forjado de virar caminho de `import()` ou
   `language=` de URL de API.
6. **Nome de agente e de mapa são dado, não dicionário.** Vêm já traduzidos da
   `valorant-api.com` pelo `language=` — e é por isso que a chave de cache dos assets
   carrega o idioma.

**Chave faltando não é tratada, é impedida:** `locales.spec.ts` prova que os três arquivos
têm exatamente o mesmo conjunto de chaves, nenhuma com valor vazio e todas com os **mesmos
parâmetros de interpolação** — um `{count}` perdido na tradução não quebra nada, a frase só
perde o número e vira "partidas nesta aba". O fallback para `en` dentro de `t()` cobre só a
janela do `import()`; sem a prova de paridade, o que apareceria na tela seria a chave crua —
`event.standings.qualified` no meio da tabela.

Esse spec tem uma **âncora** antes da comparação (`reference.length > 100`), e ela não é
decoração: sem ela, apagar `en.json` deixaria os três conjuntos vazios e **iguais**, e a
paridade continuaria verde sobre nada.

**O glossário (`glossary.ts`) decide o que não se traduz.** `K/D`, `ACS`, `Upper Bracket`:
quem lê esports lê isso em qualquer idioma, e "Taxa de Abates por Morte" não ajuda ninguém —
`UNTRANSLATED` exige o mesmo valor nos três dicionários, e é o que impede uma passada de
tradução bem-intencionada de desfazer a decisão sem ninguém notar. `LOCALIZED` é o inverso,
com o porquê escrito termo a termo: `Free Agent` / `Agente livre` / `Agente libre` têm forma
consagrada em cada mercado, e deixar os três iguais seria esquecer de traduzir.

**Número também é idioma, e esse foi o bug mais silencioso.** Era `toFixed(2)`, que escreve
ponto nos três: o rating de `aspas` saía `1.31` numa tela inteira em português. `es-ES` ainda
separa o número do `%` (`71 %`), o que alarga a coluna de percentual — é em espanhol que a
pílula deixa de caber, não em inglês.

**A suíte roda no idioma padrão, e o pino é único.** `shared/testing/locale.spec.ts` semeia
`DEFAULT_LOCALE` no `localStorage` num `beforeEach` de suite raiz, que o Jasmine aplica a
todo spec do projeto. Três coisas valem saber antes de mexer:

- **Fixar é obrigatório.** Sem o pino, `detectLocale()` cai em `navigator.languages` e a
  suíte passa a renderizar no idioma da máquina de quem a roda — verde num computador,
  vermelha no outro. Já mordeu o `valorant-assets.service.spec`.
- **O pino é no padrão, não num idioma escolhido a dedo.** Só o dicionário do
  `DEFAULT_LOCALE` é síncrono; fixar a suíte em outro idioma faria as telas renderizarem
  pelo fallback — e os specs afirmariam o idioma errado achando que testam o certo.
  Consequência aceita: trocar o padrão reescreve o texto que ~30 specs afirmam, e é por isso
  que há um teste afirmando o próprio `DEFAULT_LOCALE` — a troca falha ali primeiro, com o
  motivo à vista, em vez de virar trinta falhas de rótulo espalhadas.
- **Número lido de volta do DOM passa por `parseLocalizedNumber`** (`shared/testing/`).
  `Number('1,25')` é `NaN`, e `NaN` não reprova uma comparação de ordem: `NaN > NaN` é
  `false`, então o teste de compare passou a exigir que o lado perdedor fosse o marcado.
  Silencioso nos dois casos.

**A barra superior não é deste repositório, e por isso continua em inglês.** As seções
(`Schedule`, `Live Play`, …) que aparecem acima da tela são desenhadas pelo **Host**, com os
rótulos de `remote-sections.config.ts` de lá — `MENU_MAIN` daqui não é renderizada por
ninguém enquanto o expose `./manifest` não existir. Traduzir a topbar é PR no repositório do
Host, e lá **não há agente `i18n`**: o papel só existe aqui, porque o contrato ainda não tem
`locale`. Até isso mudar, rodando acoplado a tela fica bilíngue — moldura em inglês, conteúdo
em português —, e isso é fronteira de repositório, não bug deste lado.

**Quem manda no idioma é o Host**, pela mesma lógica de `activeTab` (regra 4). A detecção
local (`localStorage` → `navigator.languages` → `pt-BR`) é o fallback de rodar sozinho, e
`applyHostLocale()` já existe esperando `state.locale` — que ainda não está no contrato.
`setLocale()` persiste porque é escolha local; `applyHostLocale()` **não** persiste, porque a
preferência é do Host e duplicá-la aqui criaria uma segunda fonte de verdade que envelhece.

### Composição é **por mapa**, e sai de um lugar só

`features/schedule/data/maps.fixture.ts` é a única derivação de veto, placar por mapa e
escalação de mapa. Três consumidores dependem dela: o Match Center (veto e mapas), o card da
agenda (o `Bind • 11-9` do card fechado e a composição do mapa aberto) e o quadro de posições
do torneio (saldo de rounds). Escrita em dois lugares, a linha do card discordaria do Match
Center da mesma partida — e isso não aparece num `git diff`.

Duas regras do domínio moram lá, com teste: agente é escolha **por mapa** (a mesma pessoa
joga de Jett num e de Raze no outro, e uma tira por série mostra o agente errado em metade
dos mapas), e **agente é único por time num mapa** — sortear por jogador independentemente
colocava dois Razes do mesmo lado, erro que passa batido porque cada jogador, sozinho, está
plausível.

O card fechado não busca o detalhe: `IMatch` carrega `bestOf` e `currentMap`, e o
`CatalogService.match()` só é chamado quando o accordion abre.

### O outlet é contêiner, não card

`.shell__outlet` não tem borda nem superfície: quem desenha a própria moldura é cada tela
(`:host` da agenda, do torneio, do compare, do Match Center e do ranking). Enquanto ele era
um card, a agenda virava um card só com dois blocos dentro — o carrossel, que tem card, e a
grade de partidas, que não tinha — e os dois encostavam sem divisão visível.

### Chaveamento: o alinhamento é da grade

`event-bracket` dá a cada confronto `2^rodada` faixas da grade da seção, e ele se centra
nelas. É isso que faz a Upper Final nascer no meio exato das duas Upper Semifinals — e é o
que permite desenhar os conectores em 25% e 75% da faixa, onde os dois confrontos
anteriores estão. Centralizar com `margin` ou `space-around` funciona só para a chave do
fixture de hoje; na primeira chave de 16 desalinha.

O card tem **dois destinos**: o nome do time abre o perfil do time, e o resto do card abre o
Match Center por um link de cobertura (`position: absolute; inset: 0`) com os botões de time
por cima. `<button>` dentro de `<a>` é HTML inválido — o navegador desfaz o aninhamento e um
dos dois cliques para de funcionar.

### Região é do **clube**; nacionalidade é da pessoa

Os dois campos existem e não são intercambiáveis. `MatchRegion` (`americas`, `emea`,
`pacific`, `cn`) descreve o **circuito em que o clube compete** — é o que os chips do shell
recortam, e é legítimo filtrar por ele. `country` (`core/data/nationalities.ts`) descreve
**de onde a pessoa é**.

Confundi-los dava um dado que muda sozinho e muda errado: um brasileiro que assina com a
FNATIC passa a competir em EMEA sem deixar de ser brasileiro, e uma coluna de "Região" na
linha dele estava descrevendo o contrato de trabalho como se fosse a pessoa. Por isso:

- **Nenhuma tela escreve região como fato do jogador.** A tabela de Statistics mostra
  `País`, e o perfil também — "Região" saiu da lista de fatos, porque o clube já está no
  cabeçalho, clicável.
- `IRankedPlayer.region` continua existindo **só para o filtro**, e o comentário no tipo diz
  isso. O `asOneOf(..., 'americas')` do adapter erra o balde de filtro no pior caso; ele não
  escreve nada falso na tela, porque o campo não é exibido.
- `nationalities.ts` é módulo próprio, e não parte de `players.fixture.ts`, por causa do grafo
  de imports: `players.fixture` já importa `players.registry`, então a registry não pode
  importar de volta. Como as duas precisam do país — a registry para a tabela, o fixture para
  o perfil —, ele precisa de um terceiro lugar. Mesmo motivo de a região sair da partida, e
  não do catálogo de times.

### Um jogador, uma lista

`core/data/players.registry.ts` é a fonte única: Weekly Ranking, **tabela de Statistics**,
perfil, tira de elenco do time e scoreboard do Match Center derivam todos dela, e as fórmulas
(`ratingFrom`, `adrFrom`, `kastFrom`, …) vivem lá. A tabela cheia entra por
`CatalogService.playerStats()`, que é o mesmo `rankingPayload` sem corte — e não uma segunda
origem "só para a tela grande", que é exatamente como a divergência voltaria. Antes cada tela tinha a sua — `aspas` aparecia com rating 1.31 no
ranking e 1.21 no modal. **Não declare estatística de jogador em outro arquivo**:
`players.fixture.ts` guarda só biografia (nome civil, país, idade, troféus, passagens
anteriores), que é o que não dá para derivar. O ranking passa por `CatalogService.ranking()`,
pela mesma fronteira de adapters que o resto.

### `obj[valorDaOrigem]` alcança o prototype — cinco vezes até agora

`TABELA[valor] ?? padrão` **não** degrada quando `valor` é `constructor`, `toString` ou
`__proto__`: a propriedade herdada volta como função, que é truthy, e escapa do `??`. Já
mordeu `filterMatches`, `agentAvatar`, `teamShort`, `roleForAgent` e o rótulo de estado do
`match-card` — esse último escrevia `function Object() { [native code] }` na pílula.

A política é `Object.hasOwn` antes de indexar, ou `asOneOf` contra lista fechada. Vale para
**todo** valor que vem do dado, e `constructor` passa por `asId` (é tudo minúscula), então o
guard de forma não cobre isto.

`IMatch` merece atenção extra: é o único tipo do remote que **não** passa por adapter — o
`CatalogService.match()` usa a partida da agenda como base de propósito, para a grade e o
Match Center não discordarem — e `MATCHES` vira resposta de API quando a agenda tiver
endpoint.

### Responsividade: uma escala só, em `src/styles/_breakpoints.scss`

Havia **nove** breakpoints no repositório, inventados um a um dentro de cada componente —
520, 560, 600, 640, 700, 760, 900, 1024 e 1100. Cada arquivo estava certo sozinho e errado em
conjunto: a agenda caía para uma coluna em 900px enquanto o layout só empilhava em 1024px,
então entre 900 e 1024 a grade ficava com uma coluna espremida ao lado de uma sidebar de
290px.

Agora há `$sm: 640px`, `$md: 768px`, `$lg: 1024px` e `$xl: 1280px`, com `below()` e `above()`.
Chega por `includePaths` no `angular.json` (`@use 'breakpoints' as bp;`), e não por caminho
relativo — isso é compilação, não runtime, então nada disso entra no bundle federado e o
problema do `styles.scss` não se aplica.

**As decisões de forma, por faixa:**

| O quê | `< sm` | `md` | `xl` |
| --- | --- | --- | --- |
| Layout | 1 coluna | 1 coluna | `290px minmax(0,1fr)`, sidebar `sticky` |
| Barra de filtros | empilhada | em linha | em linha |
| Carrossel de transferências | 1 card | 2 cards | 3 cards |
| Grade de partidas / Live Play | 1 coluna | 1 coluna | 2 colunas, card aberto atravessa |
| Roster strip do time | 2 colunas | tira de 5 | tira de 5 |

Três coisas que não são óbvias e têm motivo:

- **`xl` é o corte das grades de duas colunas** porque é onde o layout abre a segunda coluna.
  Antes disso a área principal divide espaço com a sidebar, e dois cards ali espremiam o
  placar até `LEV` virar `LE…`.
- **A composição de agentes usa `auto-fit`, e não `@media`.** Ela aparece em três larguras na
  mesma página — card fechado, card expandido atravessando duas colunas e dentro de modal — e
  `@media` responde pela **janela**, que é a mesma nas três.
- **O input de busca tem 16px no celular.** O Safari do iOS dá zoom automático em campo com
  fonte menor que isso ao receber foco, e a página volta desenquadrada. Não é escolha
  estética.

**Fileira que não cabe rola, não quebra** (`bp.no-scrollbar` + `scroll-snap`): chips de
região, filtros de estado, abas de modal e tira de elenco. Quebrar põe o último item sozinho
numa segunda fileira, que deixa de parecer um grupo. Quem usa `no-scrollbar` precisa de outra
pista de que há mais conteúdo — um item cortado na borda serve.

**Alvo de toque:** `bp.touch-target` estende a área clicável para 44px por um `::after`, sem
mexer no desenho. Vários controles do DS são pílulas de 26px, e engordar todos quebraria a
densidade. Como o alvo mora num pseudo-elemento, medi-lo exige `getComputedStyle(el,
'::after')` — ver `shared/testing/viewport.ts`.

**Modal:** `max-height` em `dvh` com `vh` de reserva na linha anterior. Em celular, `100vh` é
a altura *sem* as barras do navegador; a versão com `height: 100vh` punha o rodapé do diálogo
atrás da barra de endereço, inalcançável.

**O que o teste de responsividade cobre, e o que não cobre.** `shared/testing/responsive.spec.ts`
monta cada tela num contêiner de largura fixa e mede `scrollWidth`. As regras de `@media`
continuam avaliadas contra a janela do Karma, então o que se mede é o layout **desktop
espremido** na largura alvo — mais severo que o real, e por isso útil como piso. Não dá para
afirmar "responsivo" só com ele; viewport de verdade é verificação manual. Há teste que prova
que a medição sabe reprovar, porque um teste de transbordo que nunca acusa transbordo é pior
que nenhum.

### Contêiner que rola é focável e tem nome

`overflow-x: auto` num elemento cujos filhos não são controles deixa o conteúdo rolado para
fora **inalcançável sem mouse**: o `Tab` não pousa no contêiner e não há botão para o foco
percorrer. As tabelas do remote já seguiam a regra; a prateleira de troféus era a exceção, e
um currículo de dez títulos tinha os últimos escondidos.

A política: `tabindex="0"`, `role="group"` e um `aria-label` que **conta** o que há dentro —
"Troféus" sozinho não diz a quem ouve que existe mais do que o visível. `scroll-a11y.spec.ts`
varre as telas por `overflowX` e exige contêiner focável **ou** descendente focável.

Onde a barra é escondida (`bp.no-scrollbar`), ela é a única pista de que há mais conteúdo —
por isso a prateleira usa `scrollbar-width: thin`, e não `none`: lá os itens não são
controles, e não há foco percorrendo a fileira para revelá-los.

### Navegação relativa — leia antes de escrever um `routerLink`

`..` sobe **um** segmento e para no teto da rota atual. `['..','..','x']` não sobe dois
níveis: produz um `..` **literal** na URL, que não casa com rota nenhuma e falha sem erro.
`routerLink=".."` a partir de `schedule/match/:id` dá `/schedule/match`, que também não é
rota — era um link morto no Match Center.

Por isso todo link entre telas resolve contra `REMOTE_ROOT_ROUTE`
(`core/layout/remote-root-route.ts`), que o `LayoutComponent` provê com a própria rota:

```ts
[routerLink]="['event', id]" [relativeTo]="remoteRoot"
router.navigate(['schedule', 'match', id], { relativeTo: this._remoteRoot })
```

`route.root` é **o errado**: federado, a raiz do `Router` é a do Host, e sair de lá navega
para fora do jogo. `schedule.routes.spec.ts` resolve as URLs de verdade e guarda as
armadilhas.

**Componente montado em duas alturas da árvore não pode contar segmentos.** O
`app-match-card` serve à agenda (`schedule/:filter`) e ao Live Play (`live`): o CTA dele era
`['..','match',id]`, que fechava em `/schedule/match/:id` na primeira e em `/match/:id` — que
não é rota — na segunda. Federado isso não é um link morto e pronto: a `NavigationError` sobe
para o `ErrorHandler` do **Host** e dispara a rota de fallback dele.

E o teste que cobria isso montava o card com `provideRouter([])` e afirmava
`toContain('/match/')` — que casa com o endereço quebrado tão bem quanto com o certo. **Teste
de rota sem tabela de rotas não testa rota**: resolva a URL contra `provideRouter(appRoutes)`,
como o resto deste spec faz.

**As três emendas com o Host**, que concentram o que hoje é local e amanhã vem do contrato:

- `ClockService` (`core/state/`) — `now()` e `timezone()`. Nenhum componente cria timer nem
  chama `new Date()`: quando o contrato entrar, `set()`/`setTimezone()` passam a ser
  alimentados por `state.now()` e `state.timezone()` e nenhum componente muda.
- `ShellStateService` (`core/state/`) — busca, ligas, região, filtro de transferências, Sem
  Spoilers e perfil aberto. Mesma ideia para `state.searchQuery()`.
- `I18nService` (`core/i18n/`) — o idioma. `applyHostLocale()` já existe e ninguém chama;
  quando `state.locale` entrar no contrato, é um `effect` na raiz do remote e nenhum
  componente muda, porque todos já leem o signal.

Formate data **sempre** por `shared/utils/format-date.ts` e número por `format-number.ts`,
que exigem **idioma e fuso** por parâmetro — ambos vêm do `I18nService` (`intlLocale()`) e do
`ClockService`. `toLocaleTimeString`/`toLocaleDateString` sem `timeZone` é o bug que essas
funções fecham, e um `const LOCALE` fixo lá dentro era o outro: havia um, e por ele passava
**toda** data do remote, deixando `21 Dec` intacto no meio de um texto em português.

**Ainda não existe:**

- `@esr/host-contract` em `dependencies`, o expose `./manifest` e qualquer consumo de
  `ESR_HOST_CONTEXT`. **Hoje o Host recusaria este remote.** O pacote existe e está em
  `1.0.0` no repo do Host, mas é consumido lá por npm workspace — daqui falta publicá-lo
  (GitHub Packages) ou empacotá-lo; ver "Consumindo o contrato" abaixo.
- API **de dados** de esports: partidas, times e jogadores continuam vindo de fixture.
  `core/data/adapters/` valida `unknown` à mão (`shared/utils/guards.ts`) e nunca lança, e
  `CatalogService` é a emenda: quando o endpoint chegar, muda o miolo dos métodos dele e
  nenhum componente é tocado. **Nenhuma tela importa fixture direto** — a Live Play fazia
  isso, e o preço apareceu em dois lugares: ela não acompanharia a troca por API, e o
  `_liveTotal` dela, lido de uma constante de módulo, tornava o estado vazio **inalcançável**
  até para teste. Estado que nenhum dublê consegue produzir é estado que ninguém nunca viu. **Assets oficiais, esses, já vêm de rede** — ver abaixo.
- Tema **vindo do Host**. Os tokens, o dark mode, Inter e `tabular-nums` existem, mas no
  `:host` de `LayoutComponent` — e quem marca `data-theme` hoje é o `AppComponent`, que só
  roda standalone (e semeia **escuro**, que é o DS de referência). Sob o contrato quem manda
  é `state.theme()`; `src/styles.scss` continua só com o fundo do documento, porque federado
  ele não é carregado.
- Estados de loading / error de verdade (há `@empty` na lista de partidas, separando "aba
  vazia" de "os filtros zeraram a lista").
- **`locale` vindo do Host, e seletor de idioma na UI.** O motor dos três idiomas existe e
  `applyHostLocale()` está pronto, mas `state.locale` não está no contrato — acrescentá-lo é
  PR no repositório do Host primeiro. Enquanto isso o idioma é detectado localmente e não há
  como trocá-lo por clique; só por `localStorage` ou pelo idioma do navegador.
- **Revisão humana das traduções.** `pt-BR` e `es` saíram de uma passada só, e o teste prova
  paridade e forma, não acerto: `locales.spec.ts` não sabe dizer se a frase em espanhol soa
  bem, nem se a pílula ainda cabe depois de traduzida.

**Violações conhecidas do contrato, já no código:**

- `MENU_MAIN` e `MENU_SCHEDULE` declaram as seções localmente, enquanto o contrato as quer em
  `manifest.tabs` (regra 4). A parte de `activeTab` **já está resolvida**: quem navega entre
  seções é o Host, desde que o `val-primary-nav` saiu. O que falta é publicar a lista —
  `MENU_MAIN` já tem a forma exigida: `route` passa por `isSafeRouteSegment` e `label` cabe em
  `titleMaxLength`.
- **O `route` de `MENU_MAIN` é o caminho local, e não o `id` da seção no Host** (`live` vs.
  `live-play`, `event` vs. `events`, `stats` vs. `statistics`). Enquanto divergirem, quem casa
  os dois é o `remote-sections.config.ts` **do Host** — sem ele, metade das seções não acha
  rota filha e o Host cai no `coming-soon` com este remote no ar. Alinhar `app.routes.ts` aos
  ids do Host aposenta esse mapa, e é mudança que atravessa os dois repositórios.
- ~~**Texto de UI em dois idiomas.**~~ **Resolvido.** As telas misturavam inglês
  (`Schedule`, `Statistics`) e português (`Eventos`, `Em andamento`, `AO VIVO`); hoje todo
  texto sai do dicionário, e o padrão é `pt-BR`. Ver "Idioma: dicionário em runtime".

## Convenções de código

- Componentes standalone, `inject()` em vez de constructor injection.
- Estado em **signals**; RxJS só na borda de I/O (`HttpClient`, eventos do Router).
- Código novo: `ChangeDetectionStrategy.OnPush`.
- Interfaces de domínio com prefixo `I` (`IMatch`, `ITeam`), seguindo o que já existe.
- Comentário explica **porquê**, não o quê — veja `assets.config.ts` e `match.model.ts`.
- **Não há reset global.** `styles.scss` só é carregado rodando sozinho, então nada de
  `* { box-sizing: border-box }` chega ao bundle federado — e um `:host` não cascateia
  `box-sizing` para o template de outro componente. Componente que soma `padding` com
  `height`/`width` em porcentagem declara `box-sizing: border-box` no próprio SCSS. Foi o que
  fazia o card de transferência nascer 30px mais alto que a linha do carrossel e ter o rodapé
  cortado. Pelo mesmo motivo, o `:host` de um componente que vira item de grade ou de flex
  precisa de `display: block` — o padrão é `inline`, e inline não entrega altura para medir.
- **Texto de UI não é literal no template** — vai para `src/locales/*.json` nos três idiomas
  e sai por `t()`. Chave nova sem as três traduções reprova em `locales.spec.ts`. O idioma
  padrão é **`pt-BR`**; escreva a chave nova primeiro nele, que é o que a tela serve no
  primeiro quadro. Comentários, specs e docs seguem em português.
  (A convenção era "textos de UI em inglês". Ela descrevia como *escrever* a tela quando só
  havia um idioma; com dicionário, o que ela dizia virou `en.json`.)
- Entrada desconhecida na URL **degrada**, não quebra: `filterMatches` cai em "todas" em vez
  de 404. Mantenha esse padrão.

---

# Agentes e ordem de revisão

Instruções completas em `.claude/agents/`. Cada agente tem Escopo, Regras de Ouro, Checklist
de Review e Entregáveis. **Seis** desses papéis existem também no repositório do Host — um PR
que mexe nos dois lados passa pelo agente equivalente lá também. O sétimo, `i18n`, é só
daqui por enquanto: o Host ainda não expõe `locale` no contrato, e acrescentá-lo é PR de lá.

| Agente | Dono de |
| --- | --- |
| [`backend`](.claude/agents/backend.md) | DTOs, serviços de API, cache, Zod, `./manifest` |
| [`frontend`](.claude/agents/frontend.md) | Exposes, consumo de `ESR_HOST_CONTEXT`, layout, carrossel, accordion, countdown, modais |
| [`ui-ux`](.claude/agents/ui-ux.md) | Fidelidade ao DS do Host, light/dark, tipografia, perfis HLTV, responsivo |
| [`i18n`](.claude/agents/i18n.md) | Dicionários `pt-BR`/`en`/`es`, troca de idioma em runtime, `locale` na fronteira, `Intl` de data e número |
| [`qa`](.claude/agents/qa.md) | Unitários, testes de contrato, loading/empty/error, fallback de imagem, fluxos entre modais |
| [`redteam`](.claude/agents/redteam.md) | Fuzzing da busca, bypass de Sem Spoilers, Pick'em, race em contadores, payload hostil |
| [`cybersecurity`](.claude/agents/cybersecurity.md) | XSS, validação de schema, segredos, `npm audit` |

## Ordem

```
backend ──► frontend ──► ui-ux ──► i18n ──► qa ──► redteam ──► cybersecurity
   │            │                     │             ▲              │
   └── DTOs ────┘                     └── layout ───┘              │
                                          quebrado                 │
                                                  └── regressão ───┘
```

1. **backend** fecha DTOs, schemas e o `./manifest` antes de qualquer tela. Nada de `any`
   atravessando a fronteira nem resposta de API chegando a componente sem validação.
2. **frontend** implementa o consumo do contexto, as rotas e os componentes contra esses
   tipos. Não inventa campo que o `backend` não declarou.
3. **ui-ux** veste as telas com os tokens do Host; não altera lógica de federação nem de
   dados.
4. **i18n** entra com a tela já montada — traduzir o que ainda vai mudar de forma é
   retrabalho —, e devolve ao **ui-ux** o que a tradução estourou: é em espanhol que a
   pílula deixa de caber, não em inglês.
5. **qa** cobre contrato e estados, incluindo API fora do ar, imagem 404 e paridade de
   chaves entre os idiomas.
6. **redteam** ataca o que os quatro construíram e entrega PoCs reproduzíveis.
7. **cybersecurity** endurece o que o redteam achou e o que é preventivo. Toda correção volta
   para **qa** como teste de regressão.

Mudança no contrato (`@esr/host-contract`) é **sempre** um PR no repositório do Host
primeiro, pelo `backend` de lá, com bump de major quando quebra — e só depois o PR daqui.
Nenhum agente deste repositório edita o contrato, e nenhum duplica os tipos dele localmente
"só para destravar".
