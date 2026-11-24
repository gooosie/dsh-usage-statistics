import type { Context } from '@deepseek-ai/cordis'
import { defineDomain, domainTable } from '@deepseek-ai/dsh-storage-domain'
import { z } from 'zod'
import { priceSchema, type Price } from './remote.ts'

const pricingDomain = defineDomain({
  name: 'usage_ledger_pricing',
  version: 1,
  global: { schema: z.boolean(), initial: false },
  tables: { overrides: domainTable(z.custom<Price>(value => priceSchema.safeParse(value).success)) },
})

const legacyDomain = defineDomain({
  name: 'usage_stats_pricing',
  version: 1,
  tables: { overrides: domainTable(z.unknown()) },
})

export async function openPricingStore(storage: Context['storageDomain']) {
  const ledger = await storage.open(pricingDomain)
  try {
    if (ledger.global.get()) return ledger

    const openLegacy = storage.get(legacyDomain.name)
    const legacy = openLegacy ?? await storage.open(legacyDomain)
    try {
      const overrides = ledger.table('overrides')
      for (const [key, value] of legacy.table('overrides').entries()) {
        const parsed = priceSchema.safeParse(value)
        if (parsed.success && overrides.get(key) === undefined) {
          await overrides.put(key, parsed.data)
        }
      }
    } finally {
      if (!openLegacy) await legacy.close()
    }

    // Mark completion only after the writes, so retrying never replaces a saved price.
    await ledger.global.set(true)
    return ledger
  } catch (error) {
    await ledger.close()
    throw error
  }
}
