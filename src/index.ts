import { createHash } from 'node:crypto'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remote-access'
import type {} from '@deepseek-ai/dsh-session-persistence'
import type { KvTable } from '@deepseek-ai/dsh-storage-domain'
import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import Schema from '@deepseek-ai/schemastery'
import { UsageIndex } from './index-store.ts'
import { builtInPrices, routeKey } from './pricing.ts'
import { openPricingStore } from './pricing-store.ts'
import { namespace, priceSchema, serviceKey, type ListedPrice, type Price, type PriceKey, type Query, type UsageSnapshot } from './remote.ts'
import { summarize } from './summarize.ts'

export const name = '@gooosie/dsh-usage-statistics'
export const inject = ['sessionPersistence', 'remoteAccess', 'storageDomain']

const rate = Schema.number().min(0).max(1_000_000)
export const Config = Schema.object({
  pricing: Schema.array(Schema.object({
    provider: Schema.string().required(),
    model: Schema.string().required(),
    input: rate.required(),
    output: rate.required(),
    cacheRead: rate,
    cacheWrite: rate,
    tariff: Schema.union(['fixed', 'deepseek']).default('fixed'),
  })).default([]),
})

type ConfiguredPrice = Pick<Price, 'model' | 'input' | 'output'> & {
  provider: string
  cacheRead?: number
  cacheWrite?: number
  tariff?: Price['tariff']
}

function storageKey({ provider, model }: PriceKey): string {
  return createHash('sha256').update(routeKey(provider, model)).digest('hex')
}

class UsageRemote extends TypertRemoteService {
  private readonly index: UsageIndex
  private readonly configured: readonly Price[]
  private readonly saved: KvTable<string, Price>

  constructor(ctx: Context, options: { configured: readonly ConfiguredPrice[]; saved: KvTable<string, Price> }) {
    super(ctx, serviceKey, { namespace })
    this.index = new UsageIndex(ctx.sessionPersistence)
    this.configured = options.configured.map(price => priceSchema.parse({
      ...price,
      cacheRead: price.cacheRead ?? null,
      cacheWrite: price.cacheWrite ?? null,
      tariff: price.tariff ?? 'fixed',
    }))
    this.saved = options.saved
  }

  private overrides(): Map<string, Price> {
    const saved = Array.from(this.saved.entries(), ([, price]) => price)
    return new Map([...this.configured, ...saved]
      .map(price => [routeKey(price.provider, price.model), price]))
  }

  @Remote
  prices(): ListedPrice[] {
    const list = new Map<string, ListedPrice>()
    const add = (prices: Iterable<Price>, source: ListedPrice['source']) => {
      for (const price of prices) list.set(routeKey(price.provider, price.model), { ...price, source })
    }
    add(builtInPrices, 'builtin')
    add(this.configured, 'config')
    add(Array.from(this.saved.entries(), ([, price]) => price), 'custom')
    return [...list.values()]
  }

  @Remote
  async savePrice(input: Price): Promise<ListedPrice[]> {
    try {
      await this.saved.put(storageKey(input), input)
      return this.prices()
    } catch {
      throw new Error('Usage statistics could not save the price.')
    }
  }

  @Remote
  async resetPrice(input: PriceKey): Promise<ListedPrice[]> {
    try {
      await this.saved.delete(storageKey(input))
      return this.prices()
    } catch {
      throw new Error('Usage statistics could not reset the price.')
    }
  }

  @Remote
  async query(input: Query): Promise<UsageSnapshot> {
    try {
      const { attempts, failures } = await this.index.read(
        (id) => this.ctx.remoteAccess.allows({ kind: 'session', id }),
        input.ends[input.ends.length - 1],
      )
      return summarize(attempts, input, this.overrides(), failures)
    } catch {
      throw new Error('Usage statistics could not read the session store.')
    }
  }
}

export async function apply(ctx: Context, config: { pricing?: readonly ConfiguredPrice[] } = {}): Promise<void> {
  const domain = await openPricingStore(ctx.storageDomain)
  ctx.effect(() => () => domain.close(), 'usage-ledger: close price storage')
  ctx.plugin(UsageRemote, { configured: config.pricing ?? [], saved: domain.table('overrides') })
}
