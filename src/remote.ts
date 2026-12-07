import * as z from 'zod/mini'

const packageName = '@gooosie/dsh-usage-statistics'
export const serviceKey = 'usage-ledger'
export const namespace = 'usageLedger'
export const action = 'usageLedger/query'
export const pageSize = 15
export const rateFields = ['input', 'output', 'cacheRead', 'cacheWrite'] as const

export const routeId = z.string().check(z.regex(/^[\w./:@+~\[\]-]{1,160}$/))
const count = z.int().check(z.nonnegative())
const timestamp = z.int().check(z.nonnegative(), z.lte(8_640_000_000_000_000))
const measure = z.nullable(z.number().check(z.nonnegative()))
const view = z.enum(['requests', 'models', 'providers'])
const requestStatus = z.enum(['success', 'failed', 'cancelled', 'limit'])
const unitPrice = z.number().check(z.nonnegative(), z.lte(1_000_000))

const priceKeySchema = z.strictObject({ provider: z.nullable(routeId), model: routeId })
export const priceSchema = z.strictObject({
  ...priceKeySchema.shape,
  input: unitPrice,
  output: unitPrice,
  cacheRead: z.nullable(unitPrice),
  cacheWrite: z.nullable(unitPrice),
  tariff: z.enum(['fixed', 'deepseek']),
})
const listedPrice = z.strictObject({
  ...priceSchema.shape,
  source: z.enum(['builtin', 'config', 'custom']),
})
const priceList = z.array(listedPrice)

const costBreakdown = z.strictObject({
  input: z.number().check(z.nonnegative()),
  output: z.number().check(z.nonnegative()),
  cacheRead: z.number().check(z.nonnegative()),
  cacheWrite: z.number().check(z.nonnegative()),
  period: z.enum(['standard', 'peak', 'offPeak']),
})

export const querySchema = z.strictObject({
  start: timestamp,
  ends: z.array(timestamp).check(z.minLength(1), z.maxLength(31)),
  provider: z.nullable(routeId),
  model: z.optional(z.nullable(routeId)),
  status: z.optional(z.nullable(requestStatus)),
  bucket: z.nullable(z.int().check(z.nonnegative(), z.lte(30))),
  view,
  page: z.int().check(z.nonnegative(), z.lte(1_000_000)),
}).check(z.refine(({ start, ends, bucket }) =>
  ends.every((end, index) => end > (ends[index - 1] ?? start))
    && ends[ends.length - 1] - start <= 92 * 86_400_000
    && (bucket === null || bucket < ends.length),
))

const totals = z.strictObject({
  requests: count,
  tokens: measure,
  tokenCoverage: count,
  input: measure,
  output: measure,
  cacheRead: measure,
  cacheWrite: measure,
  hitRate: z.nullable(z.number().check(z.nonnegative(), z.lte(1))),
  cacheCoverage: count,
  cost: measure,
  priced: count,
})

const requestRow = z.strictObject({
  sessionId: z.string().check(z.minLength(1), z.maxLength(256)),
  seq: count,
  time: timestamp,
  provider: z.nullable(routeId),
  model: z.nullable(routeId),
  status: requestStatus,
  attempt: z.int().check(z.positive()),
  input: measure,
  cacheRead: measure,
  cacheWrite: measure,
  output: measure,
  tokens: measure,
  cost: measure,
  costBreakdown: z.nullable(costBreakdown),
  durationMs: measure,
  firstTokenMs: measure,
  tokensPerSecond: measure,
})

const groupRow = z.strictObject({
  provider: z.nullable(routeId),
  model: z.nullable(routeId),
  totals,
})

const resultSchema = z.strictObject({
  overview: totals,
  trend: z.array(z.strictObject({
    requests: count,
    tokens: measure,
    cost: measure,
    hitRate: z.nullable(z.number().check(z.nonnegative(), z.lte(1))),
  })).check(z.maxLength(31)),
  providers: z.array(routeId),
  models: z.array(routeId),
  counts: z.strictObject({
    requests: count,
    providers: count,
    models: count,
  }),
  detailCount: count,
  unreadableSessions: count,
  details: z.discriminatedUnion('view', [
    z.strictObject({ view: z.literal('requests'), rows: z.array(requestRow).check(z.maxLength(pageSize)), page: count }),
    z.strictObject({ view: z.literal('models'), rows: z.array(groupRow).check(z.maxLength(pageSize)), page: count }),
    z.strictObject({ view: z.literal('providers'), rows: z.array(groupRow).check(z.maxLength(pageSize)), page: count }),
  ]),
  detailRowCount: count,
})

export type Query = z.infer<typeof querySchema>
export type UsageSnapshot = z.infer<typeof resultSchema>
export type Totals = z.infer<typeof totals>
export type RequestRow = z.infer<typeof requestRow>
export type RequestStatus = RequestRow['status']
export type GroupRow = z.infer<typeof groupRow>
export type Price = z.infer<typeof priceSchema>
export type PriceKey = z.infer<typeof priceKeySchema>
export type ListedPrice = z.infer<typeof listedPrice>
export type CostBreakdown = z.infer<typeof costBreakdown>

const codec = <Schema extends z.ZodMiniType>(type: string, schema: Schema) => ({
  mode: 'strict' as const,
  typeSymbol: `${packageName}/remote#${type}`,
  create: () => schema,
})

function descriptor(method: string, result: ReturnType<typeof codec>, input?: ReturnType<typeof codec>) {
  return {
    id: `${packageName}#UsageRemote/${method}`,
    service: serviceKey,
    namespace,
    method,
    invocation: { kind: 'direct' as const },
    parameters: input ? [{ name: 'input', wire: 'input', source: 'json' as const, codec: input }] : [],
    result,
  }
}

const descriptors = [
  descriptor('query', codec('UsageSnapshot', resultSchema), codec('Query', querySchema)),
  descriptor('prices', codec('PriceList', priceList)),
  descriptor('savePrice', codec('PriceList', priceList), codec('Price', priceSchema)),
  descriptor('resetPrice', codec('PriceList', priceList), codec('PriceKey', priceKeySchema)),
]

export const contribution = { package: packageName, descriptors }
export const TYPERT = {
  package: packageName,
  face: 'host',
  schemas: [],
  invocations: descriptors,
  model: { services: [], events: [], objects: [] },
} as const
