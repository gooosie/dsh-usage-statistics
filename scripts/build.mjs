import { fileURLToPath } from 'node:url'
import { readFileSync, rmSync } from 'node:fs'
import { build } from 'esbuild'

const absWorkingDir = fileURLToPath(new URL('../', import.meta.url))
const { name } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const common = { absWorkingDir, bundle: true, legalComments: 'eof' }

// Only this package's generated output is removed; stale bundles must never ship.
rmSync(new URL('../lib/', import.meta.url), { recursive: true, force: true })

await Promise.all([
  build({
    ...common,
    entryPoints: { index: 'src/index.ts', remote: 'src/remote.ts' },
    outdir: 'lib',
    platform: 'node',
    target: 'node24',
    format: 'esm',
    packages: 'external',
  }),
  build({
    ...common,
    entryPoints: ['src/client.tsx'],
    outfile: 'lib/client.js',
    platform: 'browser',
    target: 'es2022',
    format: 'cjs',
    external: ['react', 'react/jsx-runtime'],
    loader: { '.css': 'text' },
    banner: {
      js: `window.__ModuleLoader__.load({ id: ${JSON.stringify(name)}, factory: (require) => {\nvar module = { exports: {} };`,
    },
    footer: { js: 'return module.exports;\n} });' },
  }),
])
