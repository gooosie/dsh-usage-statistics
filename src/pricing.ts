import type { Attempt } from './attempts.ts'
import type { CostBreakdown, Price } from './remote.ts'

type RateRow = [model: string, input: number, output: number, cacheRead: number, cacheWrite: number]

// Standard short-context USD per million tokens, matching CC Switch's catalog.
// https://github.com/farion1231/cc-switch/blob/fea70d7b69068dc52a957cc8a8a5743d918db558/src-tauri/src/database/schema.rs#L1801
const standardRates: RateRow[] = [
  ['gpt-6.2-sol', 2, 10, 0.1, 2.5],
  ['gpt-6.2-astra', 8, 40, 0.4, 10],
  ['gpt-6.1-sol', 2, 10, 0.1, 2.5],
  ['gpt-6.1-terra', 1, 5, 0.05, 1.25],
  ['gpt-6-astra', 10, 50, 1, 12.5],
  ['gpt-6-sol', 2, 10, 0.2, 2.5],
  ['gpt-6-luna', 0.1, 0.5, 0.01, 0.125],
  ['gpt-5.6-sol', 4, 20, 0.4, 5],
  ['gpt-5.6-terra', 2, 12, 0.2, 2.5],
  ['gpt-5.6-luna', 0.2, 1.2, 0.02, 0.25],
  ['gpt-5.5', 5, 30, 0.5, 0],
  ['gpt-5.4', 2.5, 15, 0.25, 0],
  ['gpt-5.4-mini', 0.75, 4.5, 0.075, 0],
  ['gpt-5.4-nano', 0.2, 1.25, 0.02, 0],
  ['gpt-5.3-codex', 1.75, 14, 0.175, 0],
  ['gpt-5.3-codex-spark', 1.75, 14, 0.175, 0],
  ['gpt-5.2-codex', 1.75, 14, 0.175, 0],
  ['gpt-5.2', 1.75, 14, 0.175, 0],
  ['claude-opus-5', 5, 25, 0.5, 6.25],
  ['claude-opus-4-6', 5, 25, 0.5, 6.25],
  ['claude-sonnet-4-6', 3, 15, 0.3, 3.75],
  ['claude-haiku-4-5', 1, 5, 0.1, 1.25],
  ['gemini-3.6-flash', 0.75, 3.75, 0.075, 0],
  ['gemini-3.1-pro-preview', 2, 12, 0.2, 0],
  ['gemini-2.5-flash', 0.3, 2.5, 0.03, 0],
]

const deepSeekPeakStart = Date.parse('2026-08-17T00:00:00+08:00')
const flashUpdate = Date.parse('2026-09-10T12:00:00+08:00')

function price([model, input, output, cacheRead, cacheWrite]: RateRow, tariff: Price['tariff']): Price {
  return { model, provider: null, input, output, cacheRead, cacheWrite, tariff }
}

// DeepSeek bills input cache misses at a single rate, including any writes.
// https://api-docs.deepseek.com/quick_start/pricing/
const flash = price(['deepseek-flash', 0.3, 1.2, 0.006, 0.3], 'deepseek')
const pro = price(['deepseek-v4-pro', 1.32, 3.96, 0.044, 1.32], 'deepseek')
// https://github.com/farion1231/cc-switch/blob/main/docs/release-notes/v3.20.0-en.md
const previousFlash = price(['deepseek-flash', 0.44, 1.32, 0.014, 0.44], 'deepseek')
export const builtInPrices = [...standardRates.map(row => price(row, 'fixed')), flash, pro]
const builtInByModel = new Map(builtInPrices.map(row => [row.model, row]))

const aliases = new Map([
  ['gpt-5.6', 'gpt-5.6-sol'],
  ['deepseek-v4-flash', 'deepseek-flash'],
  ['deepseek-v4-flash-0731', 'deepseek-flash'],
  ['deepseek-v4-flash-vision-exp', 'deepseek-flash'],
  ['deepseek-v4.1-flash', 'deepseek-flash'],
  ['deepseek-v4.1-flash-1017', 'deepseek-flash'],
  ['deepseek-v4-pro-0813', 'deepseek-v4-pro'],
])

// State Council notices for the published Chinese public holiday calendars.
// https://www.beijing.gov.cn/cs/gncs/zcwj/202603/t20260327_4568275.html
// https://www.dxh.gov.cn/ZWGK/zc_zwgk/ZFWJ/TZGG/202611/t20261106_2875104.shtml
const holidays = [
  ['2026-01-01', '2026-01-03'], ['2026-02-15', '2026-02-23'], ['2026-04-04', '2026-04-06'],
  ['2026-05-01', '2026-05-05'], ['2026-06-19', '2026-06-21'], ['2026-09-25', '2026-09-27'],
  ['2026-10-01', '2026-10-07'],
  ['2027-01-01', '2027-01-03'], ['2027-02-05', '2027-02-13'], ['2027-04-03', '2027-04-05'],
  ['2027-05-01', '2027-05-05'], ['2027-06-09', '2027-06-09'], ['2027-09-15', '2027-09-15'],
  ['2027-10-01', '2027-10-07'],
]

export function deepSeekPeriod(time: number): CostBreakdown['period'] {
  if (time < deepSeekPeakStart) return 'standard'
  const utc = new Date(time)
  const hour = utc.getUTCHours()
  if (hour < 1 || (hour >= 4 && hour < 6) || hour >= 10) return 'offPeak'
  // Both peak windows fall on the same calendar date in UTC and Beijing.
  const weekday = utc.getUTCDay()
  const date = utc.toISOString().slice(0, 10)
  if (weekday === 0 || weekday === 6 || holidays.some(([start, end]) => start <= date && date <= end)) return 'offPeak'
  return 'peak'
}

function normalizeModel(model: string): string {
  const base = (model.split('/').at(-1) ?? model).toLowerCase().split(':')[0]
    .replace(/\[1m\]$/, '').replaceAll('@', '-')
    .replace(/-(?:\d{4}-\d{2}-\d{2}|\d{8})$/, '')
  return base.startsWith('claude-') ? base.replaceAll('.', '-') : base
}

export function routeKey(provider: string | null, model: string): string {
  return JSON.stringify([provider, normalizeModel(model)])
}

function findPrice(
  row: Attempt,
  overrides: ReadonlyMap<string, Price>,
): Price | undefined {
  if (row.model === null) return undefined
  const model = normalizeModel(row.model)
  const base = model.replace(/-(?:minimal|low|medium|high|xhigh)$/, '')
  const canonical = aliases.get(base) ?? base
  const candidates = new Set([model, base, canonical])
  for (const provider of new Set([row.provider, null])) {
    for (const id of candidates) {
      const override = overrides.get(routeKey(provider, id))
      if (override) return override
    }
  }
  for (const id of candidates) {
    const preset = builtInByModel.get(id)
    if (!preset) continue
    if (preset.tariff !== 'deepseek') return preset
    const time = row.pricingTime ?? row.time
    if (time < deepSeekPeakStart) return undefined
    return preset === flash && time < flashUpdate ? previousFlash : preset
  }
}

function cacheCounts(row: Attempt): [read: number, write: number] | null {
  if (row.input === null || row.prompt === null) return null
  const read = row.cacheRead ?? 0
  const write = row.cacheWrite ?? 0
  const remainder = row.prompt - row.input - read - write
  if (remainder === 0) return [read, write]
  if (remainder < 0) return null
  if (row.cacheRead === null && row.cacheWrite !== null) return [remainder, write]
  if (row.cacheWrite === null && row.cacheRead !== null) return [read, remainder]
  return null
}

export function estimateCost(row: Attempt, overrides: ReadonlyMap<string, Price>): CostBreakdown | null {
  if (row.input === null || row.output === null) return null
  const rate = findPrice(row, overrides)
  const cache = cacheCounts(row)
  if (!rate || !cache) return null
  const [read, write] = cache
  if ((read > 0 && rate.cacheRead == null) || (write > 0 && rate.cacheWrite == null)) return null
  const period = rate.tariff === 'deepseek' ? deepSeekPeriod(row.pricingTime ?? row.time) : 'standard'
  const units = period === 'offPeak' ? 2_000_000 : 1_000_000
  return {
    input: row.input * rate.input / units,
    output: row.output * rate.output / units,
    cacheRead: read * (rate.cacheRead ?? 0) / units,
    cacheWrite: write * (rate.cacheWrite ?? 0) / units,
    period,
  }
}
