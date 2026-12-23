import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { Script } from 'node:vm'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const manifest = JSON.parse(read('package.json'))
const lock = JSON.parse(read('package-lock.json'))
assert.equal(lock.name, manifest.name, 'lockfile package name')
assert.equal(lock.packages[''].name, manifest.name, 'lockfile root package name')
assert.equal(lock.version, manifest.version, 'lockfile version')

assert.ok(process.env.npm_execpath, 'Run this check with npm run check:package')
const [packed] = JSON.parse(execFileSync(process.execPath, [
  process.env.npm_execpath, 'pack', '--dry-run', '--json', '--ignore-scripts',
], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }))
const expected = [
  'package.json', 'cordis.patch.yml', 'LICENSE', 'THIRD_PARTY_NOTICES.md',
  'README.md', 'README.zh-CN.md', 'lib/index.js', 'lib/client.js', 'lib/remote.js',
].sort()
assert.deepEqual(packed.files.map(file => file.path).sort(), expected, 'unexpected or missing packed files')
assert.equal(packed.name, manifest.name)
assert.equal(packed.version, manifest.version)
for (const target of [manifest.main, manifest.dsh.bundle.patch, ...Object.values(manifest.exports)]) {
  assert.equal(typeof target, 'string')
  assert.ok(expected.includes(target.replace(/^\.\//, '')), `unpacked manifest target: ${target}`)
}
const patch = read('cordis.patch.yml')
assert.equal((patch.match(/^\s+name:/gm) ?? []).length, 1, 'bundle must mount exactly one plugin')
assert.ok(patch.includes(`name: '${manifest.name}'`), 'bundle package ownership')

const host = await import(pathToFileURL(`${root}/lib/index.js`).href)
const { TYPERT, contribution, serviceKey, namespace } = await import(pathToFileURL(`${root}/lib/remote.js`).href)
assert.equal(host.name, manifest.name, 'host package ownership')
assert.equal(typeof host.apply, 'function')
assert.equal(TYPERT.package, manifest.name, 'Typed Remote package ownership')
assert.equal(TYPERT.face, 'host')
assert.equal(contribution.package, manifest.name)
assert.deepEqual(contribution.descriptors, TYPERT.invocations)
assert.deepEqual(TYPERT.invocations.map(item => item.method).sort(), ['prices', 'query', 'resetPrice', 'savePrice'])
assert.equal(new Set(TYPERT.invocations.map(item => item.id)).size, TYPERT.invocations.length)
for (const descriptor of TYPERT.invocations) {
  assert.ok(descriptor.id.startsWith(`${manifest.name}#`))
  assert.equal(descriptor.service, serviceKey)
  assert.equal(descriptor.namespace, namespace)
  assert.equal(descriptor.invocation.kind, 'direct')
  for (const codec of [descriptor.result, ...descriptor.parameters.map(item => item.codec)]) {
    assert.equal(codec.mode, 'strict')
    assert.ok(codec.typeSymbol.startsWith(`${manifest.name}/`))
    assert.ok(codec.create()._zod, 'Zod v4 codec required by the DSH loader')
  }
}
let registration
new Script(read('lib/client.js'), { filename: 'lib/client.js' }).runInNewContext({
  window: { __ModuleLoader__: { load(value) { registration = value } } },
}, { timeout: 1000 })
assert.equal(registration?.id, manifest.name, 'browser module ownership')
assert.equal(typeof registration.factory, 'function')

// Exercise the packed client with both the 0.4 and legacy Remote keys.
for (const key of [`remote:${namespace}`, `remote.${namespace}`]) {
  const lookups = []
  let requested
  const client = registration.factory(() => ({}))
  await client.apply({
    remote: { $mount: async () => async () => {} },
    get(name) {
      if (name === 'remoteAccess') return { whenAccess(action) { requested = action } }
      lookups.push(name)
      return name === key ? {} : undefined
    },
    effect() {},
  })
  assert.deepEqual(lookups, key.includes(':') ? [key] : [`remote:${namespace}`, key])
  assert.equal(requested, `${namespace}/query`)
}

// Report only the filename and category, never the matching credential contents.
const patterns = [
  ['API key', /\bsk-(?:proj-|ant-|live-)?[A-Za-z0-9_-]{20,}/],
  ['GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})/],
  ['npm token', /\bnpm_[A-Za-z0-9]{30,}/],
  ['private key', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ['personal Windows path', /[A-Za-z]:[\\/](?:Users|workspace)[\\/]/i],
  ['personal Unix path', /\/(?:home|Users)\/[\w.-]+\//],
]
const projectFiles = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], {
  cwd: root, encoding: 'utf8',
}).split('\0').filter(Boolean)
const generatedDirectory = /(^|\/)(?:node_modules|lib|dist|coverage|playwright-report|test-results|\.dsh|\.codex|\.codex-tmp|\.playwright-mcp|\.npm-cache|\.tmp[^/]*)(?:\/|$)/
const privateOrGeneratedFile = /(^|\/)(?:\.env(?:\..*)?|\.npmrc|.*\.(?:pem|key|log|tgz|zip|tar|gz|7z|orig|rej|bak|db|sqlite3?|har|cpuprofile|tsbuildinfo)|.*~)$/
const processDocument = /(^|\/)(?:.*HANDOFF.*|RELEASE_CHECK|AUDIT_REPORT|CHECK_RESULTS)\.md$/i
const repository = manifest.repository.url.replace(/^git\+/, '').replace(/\.git$/, '')
for (const path of projectFiles) {
  assert.ok(!generatedDirectory.test(path), `generated directory in source tree: ${path}`)
  assert.ok(!privateOrGeneratedFile.test(path), `private or generated file in source tree: ${path}`)
  assert.ok(!processDocument.test(path), `local process document in source tree: ${path}`)
  if (!path.endsWith('.md')) continue
  for (const [, raw] of read(path).matchAll(/!?\[[^\]]*\]\((<?[^\s)]+>?)(?:\s+"[^"]*")?\)/g)) {
    let target = raw.replace(/^<|>$/g, '')
    if (target.startsWith(`${repository}/blob/main/`)) target = `/${target.slice(`${repository}/blob/main/`.length)}`
    else if (/^(?:https?:|mailto:|#)/.test(target)) continue
    const base = target.startsWith('/') ? pathToFileURL(`${root}/`) : pathToFileURL(`${root}/${path}`)
    const url = new URL(target.replace(/^\//, ''), base)
    url.hash = ''
    assert.ok(url.href.startsWith(pathToFileURL(root).href), `documentation link leaves the project: ${path}`)
    assert.ok(existsSync(url), `missing documentation target in ${path}: ${raw}`)
  }
}
for (const path of new Set([...projectFiles, ...expected])) {
  assert.ok(!privateOrGeneratedFile.test(path), `private or generated file: ${path}`)
  const content = read(path)
  for (const [label, pattern] of patterns) assert.ok(!pattern.test(content), `${label} found in ${path}`)
}
const history = execFileSync('git', ['log', '--all', '-p', '--format='], { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
for (const [label, pattern] of patterns) assert.ok(!pattern.test(history), `${label} found in Git history`)
console.log(`Package OK: ${packed.name}@${packed.version}, ${packed.files.length} files, ${packed.unpackedSize} unpacked bytes`)
console.log('Source tree, documentation links, host, browser, Typed Remote, manifest targets and secret scans passed.')
