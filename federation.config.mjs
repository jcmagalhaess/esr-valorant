import { withNativeFederation, fromPackageJson } from '@angular-architects/native-federation/config';

export default withNativeFederation({

  name: 'esr-valorant',

  exposes: {
    './Valorant': './src/app/app.routes.ts',
  },

  // keepAll publishes every Angular secondary entry point, not just the ones this
  // build imports. Without it a remote that reaches for an entry point the host
  // never touched falls back to its own Angular, which is a second @angular/core.
  shared: fromPackageJson({ singleton: true, strictVersion: true, requiredVersion: 'auto' })
    .patch(['@angular/*'], { includeSecondaries: { keepAll: true } }),

  // Flat externals let a remote resolve its own copy of a shared package; dense
  // externals keep them on one identity across the federation boundary.
  features: {
    denseExternals: true,
  },

  skip: [
    'rxjs/ajax',
    'rxjs/fetch',
    'rxjs/testing',
    'rxjs/webSocket',
    // `zod` fora do compartilhamento, de propósito — e o subpath junto.
    //
    // Três razões, nesta ordem. **Identidade**: nenhum schema atravessa a
    // fronteira — eles vivem aqui dentro e validam resposta de rede —, então
    // não há o que deduplicar. **Disponibilidade**: compartilhado com
    // `strictVersion`, uma versão diferente no Host derruba o remote em
    // runtime. **Peso**: módulo compartilhado é empacotado inteiro, sem
    // tree-shaking — era isso que fazia `zod/mini` sair com 432KB, quase o
    // mesmo do `zod` completo. Fora do compartilhamento, o bundler descarta o
    // que o schema não usa.
    //
    // O subpath precisa estar na lista **por extenso**: `zod` sozinho não
    // cobre `zod/mini`, que o builder trata como outra entrada.
    'zod',
    'zod/mini',
    // Add further packages you don't need at runtime
  ]

  // Please read our FAQ about sharing libs:
  // https://shorturl.at/jmzH0

});
