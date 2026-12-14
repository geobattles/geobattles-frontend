# Dependency security

## Lockfile assessment, 2026-12-14

The online npm audit including development packages reported **one affected package, high severity**. This counts packages. The remaining `tar@7.5.24` record groups 22 advisory entries, including [GHSA-mhqm-9wj8-w7r4](https://github.com/advisories/GHSA-mhqm-9wj8-w7r4). Re-run the audit before release.

Nuxt → Nitro → `@vercel/nft` → `@mapbox/node-pre-gyp@2.0.3` → `tar` is the build-time path. The tracing code uses native module lookup. The archive helper expects `tar@^7.4.0` and pipes a stream into `tar.extract(options)`. Testing that operation with `tar@8.1.8` failed because the newer API requires an input or a file. Avoid a forced major override. Track a compatible upstream fix and keep untrusted archives out of the build.

The generated Node server manifest and inspected output contained no copy of this package. The Docker runtime copies `.output` from the builder. The filtered audit (`--omit=dev`) reported zero because all direct packages are development dependencies. Neither that count nor the output check certifies the build host, runtime image or application.

## Dependency choices

- Tailwind 3.4.17 runs directly through PostCSS with its standard stylesheet ahead of the game theme. This removes the unused configuration viewer and its legacy glob chain. Keep the content paths in [nuxt.config.ts](../nuxt.config.ts) aligned with the application directories.
- The lockfile resolves `cross-spawn` to 7.1.2, `node-forge` to 1.4.5 and `terser` to 5.51.4.
- The scoped overrides in [package.json](../package.json) select `glob@14.0.6` for Workbox's `globSync` and `minimatch@11.0.13` for the archive helper's `Minimatch`. Remove each override when the upstream range admits a patched version.

## Reassessment procedure

Use Node 24.22.3/npm 11.19.1 and explicitly online auditing; offline empty output is not a clean result:

```bash
npm audit --offline=false --include=dev --package-lock-only --ignore-scripts --json
npm audit --offline=false --omit=dev --package-lock-only --ignore-scripts --json
```

Run network/package changes only within their approved scope. Inspect actual caller ranges, advisory IDs, generated artifacts and registry integrity before proposing an update. Keep direct pins/lockfile changes reviewable. Do not use force fixes, incompatible overrides or framework downgrades to improve a count.

For an accepted update, perform clean installation, formatting/type/build checks and a fresh image assessment in isolation from live generated output. Inspect runtime packages and OS exposure separately; include PWA transition checks for module changes. Report remaining findings through the release review and use [private security reporting](../SECURITY.md) for vulnerabilities.
