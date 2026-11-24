import { routeId, type Query, type RequestStatus } from './remote.ts'
import { periods, type Period } from './time-range.ts'

export type Metric = 'cost' | 'requests' | 'tokens' | 'hitRate'
export type DetailView = Query['view']
export type OptionalColumn =
  | 'provider' | 'model' | 'cost' | 'input' | 'output'
  | 'cacheRead' | 'cacheWrite' | 'tokens' | 'speed' | 'firstToken' | 'duration' | 'status'

export const metrics: readonly Metric[] = ['cost', 'requests', 'tokens', 'hitRate']
export const views: readonly DetailView[] = ['requests', 'providers', 'models']
export const statuses: readonly RequestStatus[] = ['success', 'failed', 'cancelled', 'limit']

export const allColumns: readonly OptionalColumn[] = [
  'provider', 'model', 'cost', 'input', 'output', 'cacheRead', 'cacheWrite', 'tokens', 'speed', 'firstToken', 'duration', 'status',
]

export const defaultColumns: readonly OptionalColumn[] = [
  'provider', 'model', 'cost', 'input', 'output', 'cacheRead', 'speed', 'firstToken',
]

export interface StoredPrefs {
  period: Period
  metric: Metric
  chartCollapsed: boolean
  view: DetailView
  columns: OptionalColumn[]
}

export interface StoredSessionState {
  provider: string | null
  model: string | null
  status: RequestStatus | null
  bucket: number | null
  page: number
  expanded: string | null
}

const prefsKey = 'dsh-usage-ledger:prefs:v1'
const legacyColumnsKey = 'dsh-usage-ledger:columns:v1'
const sessionKey = 'dsh-usage-ledger:session:v1'

const defaultPrefs: StoredPrefs = {
  period: 'today',
  metric: 'tokens',
  chartCollapsed: false,
  view: 'requests',
  columns: [...defaultColumns],
}

const defaultSessionState: StoredSessionState = {
  provider: null,
  model: null,
  status: null,
  bucket: null,
  page: 0,
  expanded: null,
}

let memoryPrefs: StoredPrefs | null = null
let memorySession: StoredSessionState | null = null

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

function safeRead(storage: StorageLike | undefined, key: string): unknown {
  try {
    const raw = storage?.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function safeWrite(storage: StorageLike | undefined, key: string, value: unknown): boolean {
  if (!storage) return false
  try {
    storage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

function parseColumns(value: unknown): OptionalColumn[] | null {
  if (!Array.isArray(value)) return null
  const valid = allColumns.filter(column => value.includes(column))
  return valid.length ? valid : null
}

function parseRoute(value: unknown): string | null {
  return typeof value === 'string' && routeId.safeParse(value).success ? value : null
}

function parseOneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? value as T : fallback
}

function defaultLocalStorage(): StorageLike | undefined {
  try {
    return globalThis.localStorage
  } catch {
    return undefined
  }
}

function defaultSessionStorage(): StorageLike | undefined {
  try {
    return globalThis.sessionStorage
  } catch {
    return undefined
  }
}

export function loadPrefs(storage?: StorageLike): StoredPrefs {
  const target = storage ?? defaultLocalStorage()
  const raw = safeRead(target, prefsKey)
  if (raw && typeof raw === 'object') {
    const record = raw as Record<string, unknown>
    return {
      period: parseOneOf(record.period, periods, defaultPrefs.period),
      metric: parseOneOf(record.metric, metrics, defaultPrefs.metric),
      chartCollapsed: typeof record.chartCollapsed === 'boolean' ? record.chartCollapsed : defaultPrefs.chartCollapsed,
      view: parseOneOf(record.view, views, defaultPrefs.view),
      columns: parseColumns(record.columns) ?? parseColumns(safeRead(target, legacyColumnsKey)) ?? [...defaultColumns],
    }
  }
  if (!storage && memoryPrefs) return { ...memoryPrefs, columns: [...memoryPrefs.columns] }
  return {
    ...defaultPrefs,
    columns: parseColumns(safeRead(target, legacyColumnsKey)) ?? [...defaultColumns],
  }
}

export function savePrefs(prefs: StoredPrefs, storage?: StorageLike): void {
  const wrote = safeWrite(storage ?? defaultLocalStorage(), prefsKey, prefs)
  if (!storage && !wrote) memoryPrefs = { ...prefs, columns: [...prefs.columns] }
}

export function loadSessionState(storage?: StorageLike): StoredSessionState {
  const target = storage ?? defaultSessionStorage()
  const raw = safeRead(target, sessionKey)
  if (raw && typeof raw === 'object') {
    const record = raw as Record<string, unknown>
    const status = typeof record.status === 'string' && (statuses as readonly string[]).includes(record.status)
      ? record.status as RequestStatus : null
    const bucket = typeof record.bucket === 'number' && Number.isInteger(record.bucket) && record.bucket >= 0 && record.bucket <= 30
      ? record.bucket : null
    const page = typeof record.page === 'number' && Number.isInteger(record.page) && record.page >= 0 && record.page <= 1_000_000
      ? record.page : 0
    const expanded = typeof record.expanded === 'string' && record.expanded.length > 0 && record.expanded.length <= 300
      ? record.expanded : null
    return {
      provider: parseRoute(record.provider),
      model: parseRoute(record.model),
      status,
      bucket,
      page,
      expanded,
    }
  }
  if (!storage && memorySession) return { ...memorySession }
  return { ...defaultSessionState }
}

export function saveSessionState(state: StoredSessionState, storage?: StorageLike): void {
  const wrote = safeWrite(storage ?? defaultSessionStorage(), sessionKey, state)
  if (!storage && !wrote) memorySession = { ...state }
}
