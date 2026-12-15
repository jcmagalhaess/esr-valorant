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
    // Add further packages you don't need at runtime
  ]

  // Please read our FAQ about sharing libs:
  // https://shorturl.at/jmzH0

});
