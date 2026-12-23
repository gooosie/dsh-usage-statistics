import assert from 'node:assert/strict'
import test from 'node:test'
import semver from 'semver'
import manifest from '../package.json' with { type: 'json' }

test('DSH accepts patches on the supported minor lines, including later release candidates', () => {
  // app-boot gives engines.dsh precedence over peers and includes prereleases.
  const accepts = version => semver.satisfies(version, manifest.engines.dsh, { includePrerelease: true })
  for (const version of ['0.2.2-rc.5', '0.2.2', '0.2.3-rc.1', '0.3.0-rc.2', '0.3.0-rc.5', '0.3.0', '0.3.1-rc.1', '0.3.9', '0.4.0-alpha.1']) {
    assert.ok(accepts(version), version)
  }
  for (const version of ['0.2.2-rc.4', '0.3.0-alpha.1', '0.3.0-rc.1', '0.4.0-alpha.0', '0.4.0-alpha.2', '0.4.0']) {
    assert.ok(!accepts(version), version)
  }
})

test('DSH peers match the host range and include the development versions', () => {
  for (const name of ['@deepseek-ai/dsh-llm', '@deepseek-ai/dsh-storage-domain', '@deepseek-ai/dsh-typert-protocol']) {
    const range = manifest.peerDependencies[name]
    assert.equal(range, manifest.engines.dsh, name)
    assert.ok(semver.satisfies('0.4.0-alpha.1', range), name)
  }
  for (const [name, range] of Object.entries(manifest.peerDependencies)) {
    assert.ok(semver.satisfies(manifest.devDependencies[name], range), name)
  }
})
