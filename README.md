# ESR Valorant — micro frontend

Remote de Valorant da federação do
[E-Sports Readers](https://github.com/jcmagalhaess/esports-readers), construído
com [Native Federation](https://github.com/angular-architects/module-federation-plugin).

Expõe as rotas do jogo em `./Valorant` (`src/app/app.routes.ts`), que o shell
carrega em runtime. Também roda sozinho, o que é útil para desenvolver uma tela
isolada — mas sem o shell não há barra superior nem menu.

## Requisitos

Node **24.x** — a versão exata está no `.nvmrc`, e o `engines` do
`package.json` é o que a Vercel usa para escolher o Node do build. O Angular 22
exige `^22.22.3 || ^24.15.0 || >=26.0.0`.

```bash
nvm use      # lê o .nvmrc
npm ci
```

## Rodando em desenvolvimento

```bash
npm start    # :4300
```

A porta importa: o manifesto de dev do shell procura este remote em
`http://localhost:4300/remoteEntry.json`. Para ver o jogo dentro da aplicação
de verdade, suba o shell em paralelo, na porta 4200.

## Build e testes

```bash
npm run build      # dist/esr-valorant/browser
npm test
```

## Deploy

A Vercel lê o `vercel.json` da raiz, que fixa o comando de build e o diretório
de saída — a saída do Angular fica em `dist/<projeto>/browser`, e não em
`dist/<projeto>`.

O mesmo arquivo declara `Access-Control-Allow-Origin`, que **não é opcional**:
o shell vive em outra origem e importa os módulos daqui, então sem CORS a
federação quebra em produção mesmo com os dois deploys verdes.

## Duas restrições que não dão para ignorar

O Native Federation só deduplica um pacote compartilhado quando as versões
batem **exatamente** nos dois lados. Com um descasamento, este remote carrega a
própria cópia do `@angular/core` e a injeção quebra na fronteira —
silenciosamente, sem erro de build. Subir o Angular aqui exige subir o Angular
no shell no mesmo passo.

O `@angular/animations` é dependência explícita embora não seja importado em
lugar nenhum: o `shareAll()` empacota o entry point de animations do
`@angular/platform-browser`, que resolve `@angular/animations/browser`, e o
build quebra sem ele.
