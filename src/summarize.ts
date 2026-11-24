import type { Attempt } from './attempts.ts'
import { estimateCost } from './pricing.ts'
import { pageSize, type GroupRow, type Price, type Query, type RequestRow, type Totals, type UsageSnapshot } from './remote.ts'

type PricedAttempt = Attempt & Pick<RequestRow, 'cost' | 'costBreakdown'>

function groupKey(provider: string | null, model: string | null): string {
  return JSON.stringify([provider, model])
}

function totals(rows: readonly PricedAttempt[]): Totals {
  let tokens = 0
  let tokenCoverage = 0
  let input = 0
  let inputKnown = 0
  let output = 0
  let outputKnown = 0
  let cacheRead = 0
  let cacheReadKnown = 0
  let cacheWrite = 0
  let cacheWriteKnown = 0
  let hits = 0
  let prompt = 0
  let cacheCoverage = 0
  let cost = 0
  let priced = 0
  for (const row of rows) {
    if (row.tokens !== null) {
      tokens += row.tokens
      tokenCoverage++
    }
    if (row.input !== null) {
      input += row.input
      inputKnown++
    }
    if (row.output !== null) {
      output += row.output
      outputKnown++
    }
    if (row.cacheRead !== null) {
      cacheRead += row.cacheRead
      cacheReadKnown++
    }
    if (row.cacheWrite !== null) {
      cacheWrite += row.cacheWrite
      cacheWriteKnown++
    }
    if (row.prompt !== null && row.prompt > 0 && row.cacheRead !== null) {
      prompt += row.prompt
      hits += row.cacheRead
      cacheCoverage++
    }
    if (row.cost !== null) {
      cost += row.cost
      priced++
    }
  }
  return {
    requests: rows.length,
    tokens: tokenCoverage || rows.length === 0 ? tokens : null,
    tokenCoverage,
    input: inputKnown || rows.length === 0 ? input : null,
    output: outputKnown || rows.length === 0 ? output : null,
    cacheRead: cacheReadKnown || rows.length === 0 ? cacheRead : null,
    cacheWrite: cacheWriteKnown || rows.length === 0 ? cacheWrite : null,
    hitRate: prompt ? hits / prompt : null,
    cacheCoverage,
    cost: priced ? cost : null,
    priced,
  }
}

function groups(rows: readonly PricedAttempt[], view: 'models' | 'providers'): GroupRow[] {
  const grouped = new Map<string, { provider: string | null; model: string | null; rows: PricedAttempt[] }>()
  for (const row of rows) {
    const model = view === 'models' ? row.model : null
    const key = groupKey(row.provider, model)
    const group = grouped.get(key)
    if (group) group.rows.push(row)
    else grouped.set(key, { provider: row.provider, model, rows: [row] })
  }
  return Array.from(grouped.values(), ({ provider, model, rows }) => ({ provider, model, totals: totals(rows) }))
    .sort((a, b) => (b.totals.tokens ?? -1) - (a.totals.tokens ?? -1)
      || b.totals.requests - a.totals.requests
      || groupKey(a.provider, a.model).localeCompare(groupKey(b.provider, b.model)))
}

export function summarize(
  attempts: readonly Attempt[],
  input: Query,
  prices: ReadonlyMap<string, Price>,
  unreadableSessions: number,
): UsageSnapshot {
  const end = input.ends[input.ends.length - 1]
  const inRange = attempts.filter((row) => input.start <= row.time && row.time < end)
  const providers = [...new Set(inRange.flatMap((row) => row.provider === null ? [] : [row.provider]))].sort()
  const byProvider = inRange.filter((row) => input.provider === null || input.provider === row.provider)
  const models = [...new Set(byProvider.flatMap((row) => row.model === null ? [] : [row.model]))].sort()
  const modelFilter = input.model ?? null
  const statusFilter = input.status ?? null
  const rows = byProvider
    .filter((row) => modelFilter === null || modelFilter === row.model)
    .map((row): PricedAttempt => {
      const costBreakdown = estimateCost(row, prices)
      const cost = costBreakdown
        ? costBreakdown.input + costBreakdown.output + costBreakdown.cacheRead + costBreakdown.cacheWrite
        : null
      return { ...row, cost, costBreakdown }
    })
  const buckets: PricedAttempt[][] = input.ends.map(() => [])
  for (const row of rows) buckets[input.ends.findIndex((cutoff) => row.time < cutoff)].push(row)
  const bucketRows = input.bucket === null ? rows : buckets[input.bucket]
  const requestRows = statusFilter === null ? bucketRows : bucketRows.filter((row) => row.status === statusFilter)
  const providerGroups = groups(bucketRows, 'providers')
  const modelGroups = groups(bucketRows, 'models')
  const view = input.view
  const results = view === 'requests' ? requestRows : view === 'providers' ? providerGroups : modelGroups
  const page = Math.min(input.page, Math.max(0, Math.ceil(results.length / pageSize) - 1))
  const offset = page * pageSize
  const details = view === 'requests' ? {
    view,
    page,
    rows: [...requestRows].sort((a, b) => b.time - a.time || a.sessionId.localeCompare(b.sessionId) || b.seq - a.seq)
      .slice(offset, offset + pageSize).map(({ prompt: _prompt, pricingTime: _pricingTime, ...row }) => row),
  } : {
    view,
    page,
    rows: (results as GroupRow[]).slice(offset, offset + pageSize),
  }
  return {
    overview: totals(rows),
    trend: buckets.map((bucket) => {
      const { requests, tokens, cost, hitRate } = totals(bucket)
      return { requests, tokens, cost, hitRate }
    }),
    providers,
    models,
    counts: {
      requests: requestRows.length,
      providers: providerGroups.length,
      models: modelGroups.length,
    },
    detailCount: view === 'requests' ? requestRows.length : bucketRows.length,
    detailRowCount: results.length,
    unreadableSessions,
    details,
  }
}
