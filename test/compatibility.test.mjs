import assert from 'node:assert/strict'
import test from 'node:test'
import semver from 'semver'
import manifest from '../package.json' with { type: 'json' }

const dsh04 = ['0.4.0-alpha.1', '0.4.0-alpha.2', '0.4.0-alpha.3', '0.4.0-rc.1', '0.4.0', '0.4.1']

test('DSH accepts patches on the supported minor lines, including later release candidates', () => {
  // app-boot gives engines.dsh precedence over peers and includes prereleases.
  const accepts = version => semver.satisfies(version, manifest.engines.dsh, { includePrerelease: true })
  for (const version of ['0.2.2-rc.5', '0.2.2', '0.2.3-rc.1', '0.3.0-rc.2', '0.3.0-rc.5', '0.3.0', '0.3.1-rc.1', '0.3.9', ...dsh04, '0.4.1-rc.1']) {
    assert.ok(accepts(version), version)
  }
  for (const version of ['0.2.2-rc.4', '0.3.0-alpha.1', '0.3.0-rc.1', '0.4.0-alpha.0', '0.5.0-alpha.1', '0.5.0']) {
    assert.ok(!accepts(version), version)
  }
})

test('DSH peers match the host range and include the development versions', () => {
  for (const name of ['@deepseek-ai/dsh-llm', '@deepseek-ai/dsh-storage-domain', '@deepseek-ai/dsh-typert-protocol']) {
    const range = manifest.peerDependencies[name]
    assert.equal(range, manifest.engines.dsh, name)
    for (const version of dsh04) assert.ok(semver.satisfies(version, range), name)
  }
  for (const [name, range] of Object.entries(manifest.peerDependencies)) {
    assert.equal(manifest.peerDependenciesMeta[name]?.optional, true, name)
    assert.ok(semver.satisfies(manifest.devDependencies[name], range), name)
  }
  const schema = manifest.peerDependencies['@deepseek-ai/schemastery']
  for (const version of ['3.20.2-alpha.3', '3.20.2-alpha.4', '3.21.0']) {
    assert.ok(semver.satisfies(version, schema), version)
  }
})
