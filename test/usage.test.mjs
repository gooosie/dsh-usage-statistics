import assert from 'node:assert/strict'
import test from 'node:test'
import { AttemptReader } from '../src/attempts.ts'
import { UsageIndex } from '../src/index-store.ts'
import { loadPrefs, loadSessionState, savePrefs, saveSessionState } from '../src/preferences.ts'
import { action, namespace, querySchema, serviceKey, TYPERT } from '../src/remote.ts'
import { deepSeekPeriod, estimateCost, routeKey } from '../src/pricing.ts'
import { summarize } from '../src/summarize.ts'
import { timeRange } from '../src/time-range.ts'

const source = { provider: 'api', model: 'model-1' }
const event = (seq, time, type, data) => ({ seq, time, type, data })
const raw = (time, chunk) => ({ type: 'chunk', time, chunk })
const range = { start: 1000, ends: [2000, 4000], provider: null, bucket: null, view: 'requests', page: 0 }
const step = { turn: 1, step: 0 }
const usage = { inputTokens: 20, cacheReadTokens: 75, cacheWriteTokens: 5, outputTokens: 10, totalTokens: 110 }

test('fork history, retry decisions, and multiple stream usage samples count once per settlement', () => {
  const reader = new AttemptReader('fork-id', 3)
  const inherited = [
    event(0, 1000, 'request/header', { header: { config: source } }),
    event(1, 1010, 'step/start', step),
    event(2, 1200, 'assistant/message', { ...step, usage, message: { source }, stream: [] }),
  ]
  const events = [
    ...inherited,
    event(3, 1300, 'session/end-seed', { inherited: true }),
    event(4, 1400, 'step/start', step),
    event(5, 1700, 'assistant/attempt', { ...step, stream: [raw(1699, { type: 'finish', reason: { kind: 'error' } })] }),
    event(6, 1701, 'llm/retry', step),
    event(7, 2000, 'llm/retry-started', step),
    event(8, 3000, 'assistant/message', {
      ...step, message: { source }, usage,
      stream: [
        { type: 'text-chunks', time0: 2250, index: 0, dt: [0], texts: ['hello'] },
        raw(2600, { type: 'usage', usage: { ...usage, outputTokens: 5 } }),
        raw(2980, { type: 'usage', usage }),
        raw(2990, { type: 'finish', reason: { kind: 'stop' } }),
      ],
    }),
    event(9, 3001, 'step/end', step),
  ]
  for (const record of events) reader.accept(record)
  assert.deepEqual(reader.attempts.map((row) => [row.seq, row.status, row.attempt, row.tokens]),
    [[5, 'failed', 1, null], [8, 'success', 2, 110]])
  assert.equal(reader.attempts[1].firstTokenMs, 250)
  assert.equal(reader.attempts[1].durationMs, 1000)
  assert.equal(reader.attempts[0].provider, 'api')

  const price = { ...source, input: 1, output: 2, cacheRead: 0.1, cacheWrite: 2, tariff: 'fixed' }
  const prices = new Map([[routeKey('api', 'model-1'), price]])
  const dashboard = summarize(reader.attempts, { ...range, bucket: 1 }, prices, 0)
  assert.equal(dashboard.overview.requests, 2)
  assert.equal(dashboard.overview.tokens, 110)
  assert.equal(dashboard.overview.tokenCoverage, 1)
  assert.equal(dashboard.overview.hitRate, 0.75)
  assert.equal(dashboard.overview.cost, 57.5 / 1_000_000)
  assert.deepEqual(dashboard.trend.map((bucket) => bucket.requests), [1, 1])
  assert.equal(dashboard.detailCount, 1)
  assert.equal(dashboard.details.rows[0].seq, 8)
  assert.equal('prompt' in dashboard.details.rows[0], false)
  assert.equal('pricingTime' in dashboard.details.rows[0], false)
})

test('missing accounting stays unknown, while a recorded retry and abort remain visible', () => {
  const reader = new AttemptReader('session', 0)
  for (const record of [
    event(0, 1400, 'step/start', step),
    event(1, 1500, 'llm/retry', step),
    event(2, 2200, 'assistant/attempt', {
      ...step, stream: [raw(2100, { type: 'usage', usage: { inputTokens: 5, outputTokens: 1 } })],
    }),
    event(3, 2201, 'step/end', step),
    event(4, 2202, 'turn/end', { turn: 1, reason: { kind: 'aborted' } }),
  ]) reader.accept(record)
  assert.deepEqual(reader.attempts.map((row) => [row.status, row.attempt]), [['failed', 1], ['cancelled', 2]])
  const dashboard = summarize(reader.attempts, range, new Map(), 0)
  assert.equal(dashboard.overview.tokens, null)
  assert.equal(dashboard.overview.hitRate, null)
  assert.equal(dashboard.overview.cost, null)
  assert.equal(dashboard.details.rows[0].input, 5)
  assert.equal(dashboard.details.rows[0].cacheRead, null)
})

test('index reads only permitted sessions and reuses unchanged revisions', async () => {
  let revision = 'a'
  const opened = []
  let closes = 0
  const persistence = {
    list: async () => ['visible', 'hidden'].map((id) => ({ header: { id, createdAt: 1000 }, revision })),
    open: async (id, access) => {
      opened.push([id, access])
      return {
        inheritedEventCount: 0,
        read: async () => ({ events: [event(0, 2000, 'assistant/message', { ...step, message: { source }, usage, stream: [] })] }),
        close: async () => { closes++ },
      }
    },
  }
  const index = new UsageIndex(persistence)
  const read = () => index.read((id) => id === 'visible', 3000)
  assert.equal((await read()).attempts.length, 1)
  assert.equal((await read()).attempts.length, 1)
  revision = 'b'
  assert.equal((await read()).attempts.length, 1)
  assert.deepEqual(opened, [['visible', 'read'], ['visible', 'read']])
  assert.equal(closes, 2)
})

test('query bounds reject invalid bucket boundaries and the local calendar preserves DST', () => {
  assert.equal(querySchema.safeParse(range).success, true)
  assert.equal(querySchema.safeParse({ ...range, ends: [2000, 1900] }).success, false)
  assert.equal(querySchema.safeParse({ ...range, bucket: 2 }).success, false)
  const previousZone = process.env.TZ
  try {
    process.env.TZ = 'America/New_York'
    assert.equal(timeRange('today', new Date(2026, 2, 8, 12)).ends.length, 23)
    assert.equal(timeRange('today', new Date(2026, 10, 1, 12)).ends.length, 25)
    assert.equal(timeRange('week', new Date(2026, 10, 1, 12)).ends.length, 7)
  } finally {
    if (previousZone === undefined) delete process.env.TZ
    else process.env.TZ = previousZone
  }
})

test('Codex subscription uses the built-in API prices and honors a provider override', () => {
  const row = {
    provider: 'openai-codex', model: 'openai/gpt-6.2-sol-high',
    input: 124, output: 236, cacheRead: 418000, cacheWrite: null, prompt: 418124,
    time: Date.parse('2026-11-23T10:00:00+08:00'),
  }
  const overrides = new Map()
  const base = estimateCost(row, overrides)
  assert.deepEqual(base, { input: 0.000248, output: 0.00236, cacheRead: 0.0418, cacheWrite: 0, period: 'standard' })

  const custom = {
    provider: row.provider, model: 'gpt-6.2-sol', tariff: 'fixed',
    input: 8, output: 20, cacheRead: 0.4, cacheWrite: 5,
  }
  overrides.set(routeKey(custom.provider, custom.model), custom)
  // A reported total can identify writes even if the individual field was omitted.
  const overridden = estimateCost({ ...row, prompt: 418224 }, overrides)
  assert.equal(overridden.cacheWrite, 0.0005)
  assert.equal(overridden.output, 0.00472)
  assert.equal(estimateCost({ ...row, cacheRead: null }, overrides), null)
})

test('DeepSeek peak windows use Beijing time, weekend holidays and the Flash price change', () => {
  for (const [time, expected] of [
    ['2026-11-23T08:59:59+08:00', 'offPeak'],
    ['2026-11-23T09:00:00+08:00', 'peak'],
    ['2026-11-23T12:00:00+08:00', 'offPeak'],
    ['2026-11-23T14:00:00+08:00', 'peak'],
    ['2026-11-23T18:00:00+08:00', 'offPeak'],
    ['2026-10-05T10:00:00+08:00', 'offPeak'],
    ['2026-10-10T10:00:00+08:00', 'offPeak'],
    ['2027-09-15T10:00:00+08:00', 'offPeak'],
  ]) assert.equal(deepSeekPeriod(Date.parse(time)), expected, time)

  const row = {
    provider: 'deepseek-official', model: 'deepseek-v4-flash',
    input: 1_000_000, output: 1_000_000, cacheRead: 1_000_000, cacheWrite: 1_000_000, prompt: 3_000_000,
    time: Date.parse('2026-09-10T12:00:00+08:00'),
  }
  const defaults = new Map()
  assert.deepEqual(estimateCost({ ...row, pricingTime: row.time - 1 }, defaults),
    { input: 0.44, output: 1.32, cacheRead: 0.014, cacheWrite: 0.44, period: 'peak' })
  assert.deepEqual(estimateCost(row, defaults),
    { input: 0.15, output: 0.6, cacheRead: 0.003, cacheWrite: 0.15, period: 'offPeak' })
  assert.equal(estimateCost({ ...row, model: 'deepseek-v4-pro', time: Date.parse('2026-09-14T15:00:00+08:00') }, defaults).input, 1.32)
})

test('model and status filters, tab counts, and token bucket totals summarize cleanly', () => {
  const attempts = [
    {
      sessionId: 's1', seq: 1, time: 1500, pricingTime: 1500,
      provider: 'openai-codex', model: 'gpt-6.2-sol', status: 'success', attempt: 1,
      input: 1000, cacheRead: 9000, cacheWrite: 0, output: 500, tokens: 10500, prompt: 10000,
      durationMs: 2000, firstTokenMs: 500, tokensPerSecond: 30,
    },
    {
      sessionId: 's1', seq: 2, time: 2500, pricingTime: 2500,
      provider: 'openai-codex', model: 'gpt-6.2-sol', status: 'failed', attempt: 1,
      input: 200, cacheRead: 0, cacheWrite: 0, output: 0, tokens: 200, prompt: 200,
      durationMs: 400, firstTokenMs: null, tokensPerSecond: null,
    },
    {
      sessionId: 's2', seq: 1, time: 2600, pricingTime: 2600,
      provider: 'deepseek-official', model: 'deepseek-v4-pro', status: 'success', attempt: 1,
      input: 400, cacheRead: 1600, cacheWrite: 0, output: 300, tokens: 2300, prompt: 2000,
      durationMs: 1200, firstTokenMs: 300, tokensPerSecond: 40,
    },
  ]
  assert.equal(querySchema.safeParse({ ...range, model: 'gpt-6.2-sol', status: 'failed' }).success, true)
  const full = summarize(attempts, { ...range, model: null, status: null }, new Map(), 0)
  assert.deepEqual(full.providers, ['deepseek-official', 'openai-codex'])
  assert.deepEqual(full.models, ['deepseek-v4-pro', 'gpt-6.2-sol'])
  assert.deepEqual(full.counts, { requests: 3, providers: 2, models: 2 })
  assert.equal(full.overview.input, 1600)
  assert.equal(full.overview.output, 800)
  assert.equal(full.overview.cacheRead, 10600)
  assert.equal(full.trend[0].hitRate, 0.9)

  const byModel = summarize(attempts, { ...range, provider: 'openai-codex', model: 'gpt-6.2-sol', status: 'failed' }, new Map(), 0)
  assert.equal(byModel.overview.requests, 2)
  assert.deepEqual(byModel.counts, { requests: 1, providers: 1, models: 1 })
  assert.equal(byModel.details.rows.length, 1)
  assert.equal(byModel.details.rows[0].status, 'failed')
})

test('preferences and session view state persist cleanly and ignore corrupted entries', () => {
  const memoryStorage = () => {
    const map = new Map()
    return {
      getItem: (key) => map.get(key) ?? null,
      setItem: (key, value) => { map.set(key, value) },
    }
  }

  const local = memoryStorage()
  local.setItem('dsh-usage-ledger:columns:v1', JSON.stringify(['provider', 'model', 'cost', 'status']))
  assert.deepEqual(loadPrefs(local).columns, ['provider', 'model', 'cost', 'status'])

  savePrefs({
    period: 'week',
    metric: 'cost',
    chartCollapsed: true,
    view: 'models',
    columns: ['model', 'cost'],
  }, local)
  assert.deepEqual(loadPrefs(local), {
    period: 'week',
    metric: 'cost',
    chartCollapsed: true,
    view: 'models',
    columns: ['model', 'cost'],
  })

  const broken = memoryStorage()
  broken.setItem('dsh-usage-ledger:prefs:v1', JSON.stringify({ period: 'invalid', metric: 123, chartCollapsed: 'yes', view: 'bad', columns: [] }))
  assert.equal(loadPrefs(broken).period, 'today')
  assert.equal(loadPrefs(broken).metric, 'tokens')
  assert.equal(loadPrefs(broken).chartCollapsed, false)
  assert.equal(loadPrefs(broken).view, 'requests')

  const session = memoryStorage()
  saveSessionState({
    provider: 'openai-codex',
    model: 'gpt-6.2-sol',
    status: 'failed',
    bucket: 5,
    page: 2,
    expanded: 's1:8',
  }, session)
  assert.deepEqual(loadSessionState(session), {
    provider: 'openai-codex',
    model: 'gpt-6.2-sol',
    status: 'failed',
    bucket: 5,
    page: 2,
    expanded: 's1:8',
  })

  const brokenSession = memoryStorage()
  brokenSession.setItem('dsh-usage-ledger:session:v1', JSON.stringify({ provider: 'bad space!', status: 'oops', bucket: 99, page: -1 }))
  assert.deepEqual(loadSessionState(brokenSession), {
    provider: null,
    model: null,
    status: null,
    bucket: null,
    page: 0,
    expanded: null,
  })
})

test('remote protocol belongs to the scoped usage statistics package', () => {
  assert.equal(TYPERT.package, '@gooosie/dsh-usage-statistics')
  assert.equal(serviceKey, 'usage-ledger')
  assert.equal(namespace, 'usageLedger')
  assert.equal(action, 'usageLedger/query')
})
