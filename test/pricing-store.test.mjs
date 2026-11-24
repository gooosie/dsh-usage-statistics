import assert from 'node:assert/strict'
import test from 'node:test'
import { DomainFacility } from '@deepseek-ai/dsh-storage-domain'
import { openPricingStore } from '../src/pricing-store.ts'

const price = (model, input) => ({
  provider: null, model, input, output: 2, cacheRead: null, cacheWrite: null, tariff: 'fixed',
})

test('imports old prices once, preserving newer prices and resets even after a retry', async () => {
  const former = { keep: price('keep', 1), copy: price('copy', 2), retry: price('retry', 3), invalid: {} }
  const current = { keep: price('keep', 9) }
  const snapshots = new Map([
    ['usage_stats_pricing', { global: null, tables: { overrides: former } }],
    ['usage_ledger_pricing', { global: null, tables: { overrides: current } }],
  ])
  let interrupt = true
  const kv = {
    async open({ name }) {
      const snapshot = snapshots.get(name)
      return {
        async loadAll() { return snapshot },
        async close() {},
        async putRecord(table, key, value) {
          if (key === 'retry' && interrupt) throw new Error('interrupted write')
          snapshot.tables[table][key] = value
        },
        async deleteRecord(table, key) { delete snapshot.tables[table][key] },
        async setGlobal(value) { snapshot.global = value },
      }
    },
  }
  const storage = new DomainFacility({ storage: { backend: new Map([['test', { kv }]]) }, emit() {} }, { backend: 'test' })

  await assert.rejects(openPricingStore(storage), /interrupted write/)
  assert.equal(snapshots.get('usage_ledger_pricing').global, null)
  assert.equal(current.copy.input, 2)

  interrupt = false
  const ledger = await openPricingStore(storage)
  const overrides = ledger.table('overrides')
  assert.equal(overrides.get('keep').input, 9)
  assert.equal(overrides.get('copy').input, 2)
  assert.equal(overrides.get('retry').input, 3)
  assert.equal(overrides.get('invalid'), undefined)
  await overrides.delete('copy')
  await ledger.close()

  const restarted = await openPricingStore(storage)
  assert.equal(restarted.global.get(), true)
  assert.equal(restarted.table('overrides').get('copy'), undefined)
  assert.equal(former.copy.input, 2)
  await restarted.close()
})
