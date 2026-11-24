import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Copy } from './locale.ts'
import {
  allColumns, defaultColumns, loadPrefs, loadSessionState, savePrefs, saveSessionState, statuses, views,
  type DetailView, type Metric, type OptionalColumn,
} from './preferences.ts'
import { PricingPanel, type PricingActions } from './pricing-panel.tsx'
import {
  pageSize, rateFields,
  type CostBreakdown, type GroupRow, type Query, type RequestRow, type RequestStatus, type Totals, type UsageSnapshot,
} from './remote.ts'
import { periods, timeRange, type Period, type TimeRange } from './time-range.ts'

const missing = '—'

interface Props {
  copy: Copy
  language: string
  query(input: Query): Promise<UsageSnapshot>
  pricing: PricingActions
  openSession(id: string): void
}

type ReadResult = { input: Query; snapshot: UsageSnapshot | null }

function trimDecimal(value: number, digits: number): string {
  return value.toFixed(digits).replace(/\.?0+$/, '')
}

function formatCompactUnits(value: number, threshold = 1_000): string {
  if (value >= 1_000_000_000) return `${trimDecimal(value / 1_000_000_000, 2)}B`
  if (value >= 1_000_000) return `${trimDecimal(value / 1_000_000, 2)}M`
  if (value >= threshold) return `${trimDecimal(value / 1_000, 1)}K`
  return Math.round(value).toLocaleString('en-US')
}

function formats(language: string) {
  const integer = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
  const oneDecimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })
  const axisCompact = new Intl.NumberFormat(language, { notation: 'compact', maximumFractionDigits: 1 })
  const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 })
  const currency = (digits: number) => new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits,
  })
  const dollars = currency(2)
  const smallDollars = currency(4)
  const date = new Intl.DateTimeFormat(language, { month: 'numeric', day: 'numeric' })
  const hour = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  const clock = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
  const dateTime = new Intl.DateTimeFormat(language, {
    month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  })
  const zone = new Intl.DateTimeFormat(language, { timeZoneName: 'shortOffset' })
    .formatToParts().find(({ type }) => type === 'timeZoneName')?.value

  return {
    zone,
    integer: (value: number | null) => value === null ? missing : integer.format(value),
    kpiTokens: (value: number | null) => value === null ? missing : formatCompactUnits(value, 1_000),
    cellTokens: (value: number | null) => value === null ? missing : formatCompactUnits(value, 10_000),
    axisTokens: (value: number | null) => value === null ? missing : value === 0 ? '0' : axisCompact.format(value),
    percent: (value: number | null) => value === null ? missing : percent.format(value),
    cost: (value: number | null, detail = false) => {
      if (value === null) return missing
      if (value > 0 && value < 0.0001) return '<' + smallDollars.format(0.0001)
      return (detail || (value > 0 && value < 0.01) ? smallDollars : dollars).format(value)
    },
    tick: (time: number, hourly: boolean) => (hourly ? hour : date).format(time),
    rowTime: (value: number, sameDay: boolean) => (sameDay ? clock : dateTime).format(value),
    seconds: (value: number | null) => {
      if (value === null) return missing
      if (value < 100) return `${Math.round(value)}ms`
      return `≈${oneDecimal.format(value / 1000)}s`
    },
    speed: (value: number | null) => {
      if (value === null) return missing
      const formatted = value >= 10 ? Math.round(value).toString() : oneDecimal.format(value)
      return `≈${formatted} tok/s`
    },
  }
}

type Formats = ReturnType<typeof formats>

function useDismissible(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onPointer = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) onClose()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])
  return ref
}

function CalendarIcon() {
  return <svg className="dul-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <rect x="2.25" y="3.25" width="11.5" height="10.5" rx="2" stroke="currentColor" strokeWidth="1.25" />
    <path d="M5.25 1.75v2.5M10.75 1.75v2.5M2.25 6.5h11.5" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
  </svg>
}

function ChevronDownIcon({ rotated = false }: { rotated?: boolean }) {
  return <svg className={rotated ? 'dul-icon dul-chevron dul-rotated' : 'dul-icon dul-chevron'} viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M4.25 6.25L8 10l3.75-3.75" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
}

function FilterLinesIcon() {
  return <svg className="dul-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M2.5 4.25h11M4.5 8h7M6.5 11.75h3" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
  </svg>
}

function ColumnsIcon() {
  return <svg className="dul-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <rect x="2.25" y="2.75" width="11.5" height="10.5" rx="1.75" stroke="currentColor" strokeWidth="1.25" />
    <path d="M6.25 2.75v10.5M10 2.75v10.5" stroke="currentColor" strokeWidth="1.25" />
  </svg>
}

function RefreshIcon({ spinning = false }: { spinning?: boolean }) {
  return <svg className={spinning ? 'dul-icon dul-spin' : 'dul-icon'} viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M13 8a5 5 0 1 1-1.35-3.42M13 3.25v2.75h-2.75" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
}

function TagIcon() {
  return <svg className="dul-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M8.4 2.5H4.25A1.75 1.75 0 0 0 2.5 4.25V8.4c0 .46.18.91.51 1.24l4.35 4.35a1.5 1.5 0 0 0 2.12 0l4.51-4.51a1.5 1.5 0 0 0 0-2.12L9.64 3.01A1.75 1.75 0 0 0 8.4 2.5Z" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" />
    <circle cx="5.75" cy="5.75" r="1" fill="currentColor" />
  </svg>
}

function BackIcon() {
  return <svg className="dul-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M9.75 3.75L5.5 8l4.25 4.25" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
}

function HelpBadge({ tip }: { tip: string }) {
  return <span className="dul-help" title={tip} aria-label={tip}>
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.2" />
      <path d="M6.4 6.2a1.75 1.75 0 1 1 2.48 1.6c-.56.25-.88.62-.88 1.2v.25" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="8" cy="11.65" r="0.7" fill="currentColor" />
    </svg>
  </span>
}

function niceScale(maximum: number, metric: Metric): number {
  if (metric === 'hitRate') return 1
  if (maximum <= 0) return metric === 'cost' ? 1 : 10
  const exponent = Math.floor(Math.log10(maximum))
  const place = 10 ** exponent
  const scaled = maximum / place
  if (metric === 'requests') {
    const step = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10
    return Math.max(2, step * place)
  }
  const ceiling = Math.ceil(scaled)
  return ceiling * place
}

function bucketLabel(range: TimeRange, index: number, fmt: Formats, full = false): string {
  const start = range.ends[index - 1] ?? range.start
  const hourly = range.grain === 'hourly'
  const label = fmt.tick(start, hourly)
  if (!full || range.grain === 'daily') return label
  const end = range.ends[index] - (hourly ? 0 : 1)
  return label + ' – ' + fmt.tick(end, hourly)
}

function PeriodPopover({
  value, copy, onChange,
}: {
  value: Period
  copy: Copy
  onChange(period: Period): void
}) {
  const [open, setOpen] = useState(false)
  const ref = useDismissible(open, () => setOpen(false))

  return <div className="dul-popover-wrap" ref={ref}>
    <button
      type="button"
      className="dul-control dul-period-btn"
      aria-label={copy.range}
      aria-expanded={open}
      aria-haspopup="menu"
      onClick={() => setOpen(flag => !flag)}
    >
      <CalendarIcon />
      <span>{copy[value]}</span>
      <ChevronDownIcon rotated={open} />
    </button>
    {open && <div className="dul-popover dul-period-popover" role="menu" aria-label={copy.range}>
      {periods.map(option => <button
        key={option}
        type="button"
        role="menuitemradio"
        aria-checked={value === option}
        className={value === option ? 'dul-menu-item is-selected' : 'dul-menu-item'}
        onClick={() => { onChange(option); setOpen(false) }}
      >{copy[option]}</button>)}
    </div>}
  </div>
}

function RouteFilterPopover({
  providers, models, provider, model, copy, onChange,
}: {
  providers: readonly string[]
  models: readonly string[]
  provider: string | null
  model: string | null
  copy: Copy
  onChange(next: { provider: string | null; model: string | null }): void
}) {
  const [open, setOpen] = useState(false)
  const [alignRight, setAlignRight] = useState(false)
  const [search, setSearch] = useState('')
  const ref = useDismissible(open, () => setOpen(false))

  const needle = search.trim().toLowerCase()
  const filteredProviders = providers.filter(item => item.toLowerCase().includes(needle))
  const filteredModels = models.filter(item => item.toLowerCase().includes(needle))
  const hasFilter = provider !== null || model !== null
  const label = model ? (provider ? `${provider} / ${model}` : model) : provider ?? copy.providerModel

  function toggle() {
    if (!open && ref.current) {
      const rect = ref.current.getBoundingClientRect()
      setAlignRight(rect.left + 410 > window.innerWidth - 16)
    }
    setOpen(value => !value)
  }

  return <div className="dul-popover-wrap" ref={ref}>
    <button
      type="button"
      className={hasFilter ? 'dul-control dul-control-active' : 'dul-control'}
      aria-expanded={open}
      aria-haspopup="dialog"
      onClick={toggle}
    >
      <FilterLinesIcon />
      <span className="dul-control-label">{label}</span>
      <ChevronDownIcon rotated={open} />
    </button>
    {open && <div
      className={alignRight ? 'dul-popover dul-route-popover is-right' : 'dul-popover dul-route-popover'}
      role="dialog"
      aria-label={copy.providerModel}
    >
      <div className="dul-popover-search">
        <input
          type="search"
          autoFocus
          placeholder={copy.searchRoutes}
          value={search}
          onChange={event => setSearch(event.target.value)}
        />
        {hasFilter && <button type="button" className="dul-link-btn" onClick={() => {
          onChange({ provider: null, model: null })
          setSearch('')
          setOpen(false)
        }}>{copy.clearFilters}</button>}
      </div>
      <div className="dul-route-lists">
        <div className="dul-route-group">
          <div className="dul-popover-heading">{copy.provider}</div>
          <button
            type="button"
            className={provider === null ? 'dul-menu-item is-selected' : 'dul-menu-item'}
            onClick={() => onChange({ provider: null, model: null })}
          >
            <span>{copy.allProviders}</span>
          </button>
          {filteredProviders.map(item => <button
            key={item}
            type="button"
            className={provider === item ? 'dul-menu-item is-selected' : 'dul-menu-item'}
            onClick={() => onChange({ provider: item, model: null })}
          >
            <span className="dul-truncate">{item}</span>
          </button>)}
        </div>
        <div className="dul-route-group">
          <div className="dul-popover-heading">{copy.model}</div>
          <button
            type="button"
            className={model === null ? 'dul-menu-item is-selected' : 'dul-menu-item'}
            onClick={() => { onChange({ provider, model: null }); setOpen(false) }}
          >
            <span>{copy.allModels}</span>
          </button>
          {filteredModels.length ? filteredModels.map(item => <button
            key={item}
            type="button"
            className={model === item ? 'dul-menu-item is-selected' : 'dul-menu-item'}
            onClick={() => { onChange({ provider, model: item }); setOpen(false) }}
          >
            <span className="dul-mono dul-truncate">{item}</span>
          </button>) : <p className="dul-popover-empty">{copy.noRoutesFound}</p>}
        </div>
      </div>
    </div>}
  </div>
}

function StatusFilterPopover({
  value, copy, onChange,
}: {
  value: RequestStatus | null
  copy: Copy
  onChange(status: RequestStatus | null): void
}) {
  const [open, setOpen] = useState(false)
  const ref = useDismissible(open, () => setOpen(false))

  return <div className="dul-popover-wrap" ref={ref}>
    <button
      type="button"
      className={value ? 'dul-ghost-control is-active' : 'dul-ghost-control'}
      aria-expanded={open}
      aria-haspopup="menu"
      onClick={() => setOpen(flag => !flag)}
    >
      <FilterLinesIcon />
      <span>{value ? copy[value] : copy.status}</span>
      <ChevronDownIcon rotated={open} />
    </button>
    {open && <div className="dul-popover dul-menu-popover" role="menu" aria-label={copy.status}>
      <button
        type="button"
        role="menuitemradio"
        aria-checked={value === null}
        className={value === null ? 'dul-menu-item is-selected' : 'dul-menu-item'}
        onClick={() => { onChange(null); setOpen(false) }}
      >{copy.allStatuses}</button>
      {statuses.map(item => <button
        key={item}
        type="button"
        role="menuitemradio"
        aria-checked={value === item}
        className={value === item ? 'dul-menu-item is-selected' : 'dul-menu-item'}
        onClick={() => { onChange(item); setOpen(false) }}
      >
        <span className={`dul-status-dot dul-status-${item}`} aria-hidden="true" />
        <span>{copy[item]}</span>
      </button>)}
    </div>}
  </div>
}

function ColumnsPopover({
  visible, copy, onChange,
}: {
  visible: readonly OptionalColumn[]
  copy: Copy
  onChange(next: OptionalColumn[]): void
}) {
  const [open, setOpen] = useState(false)
  const ref = useDismissible(open, () => setOpen(false))

  const labels: Record<OptionalColumn, string> = {
    provider: copy.provider,
    model: copy.model,
    cost: copy.cost,
    input: copy.input,
    output: copy.output,
    cacheRead: copy.cacheHit,
    cacheWrite: copy.cacheWrite,
    tokens: copy.totalTokens,
    speed: copy.speed,
    firstToken: copy.firstToken,
    duration: copy.duration,
    status: copy.status,
  }

  function toggle(column: OptionalColumn) {
    const exists = visible.includes(column)
    const next = exists
      ? visible.filter(item => item !== column)
      : allColumns.filter(item => item === column || visible.includes(item))
    if (next.length > 0) onChange(next)
  }

  return <div className="dul-popover-wrap" ref={ref}>
    <button
      type="button"
      className="dul-icon-btn"
      title={copy.columns}
      aria-label={copy.columns}
      aria-expanded={open}
      aria-haspopup="menu"
      onClick={() => setOpen(flag => !flag)}
    >
      <ColumnsIcon />
    </button>
    {open && <div className="dul-popover dul-columns-popover" role="menu" aria-label={copy.columns}>
      <div className="dul-popover-top">
        <span className="dul-popover-heading">{copy.columns}</span>
        <button type="button" className="dul-link-btn" onClick={() => onChange([...defaultColumns])}>
          {copy.resetColumns}
        </button>
      </div>
      {allColumns.map(column => {
        const checked = visible.includes(column)
        return <label key={column} className="dul-check-item">
          <input type="checkbox" checked={checked} onChange={() => toggle(column)} />
          <span>{labels[column]}</span>
        </label>
      })}
    </div>}
  </div>
}

function OverviewChartCard({
  data, trend, range, metric, collapsed, bucket, copy, fmt,
  onSelectMetric, onToggleCollapse, onSelectBucket,
}: {
  data?: Totals
  trend?: UsageSnapshot['trend']
  range: TimeRange
  metric: Metric
  collapsed: boolean
  bucket: number | null
  copy: Copy
  fmt: Formats
  onSelectMetric(metric: Metric): void
  onToggleCollapse(): void
  onSelectBucket(index: number | null): void
}) {
  const [hovered, setHovered] = useState<number | null>(null)

  const tokenTip = useMemo(() => {
    if (!data || data.tokens === null) return copy.tokenHint
    const parts = [
      `${copy.input} ${fmt.cellTokens(data.input)}`,
      `${copy.output} ${fmt.cellTokens(data.output)}`,
      `${copy.cacheHit} ${fmt.cellTokens(data.cacheRead)}`,
    ]
    if (data.cacheWrite) parts.push(`${copy.cacheWrite} ${fmt.cellTokens(data.cacheWrite)}`)
    return `${copy.tokenHint}\n${parts.join(' · ')}`
  }, [copy, data, fmt])

  const kpis: {
    id: Metric
    label: string
    value: string
    tip?: string
    sub?: string
  }[] = [
    {
      id: 'cost',
      label: copy.totalCost,
      value: fmt.cost(data?.cost ?? null),
      tip: copy.costHint,
      sub: data && data.requests > 0 && data.priced < data.requests
        ? (data.priced ? `${fmt.integer(data.priced)}/${fmt.integer(data.requests)} ${copy.priced}` : copy.noPricing)
        : undefined,
    },
    {
      id: 'requests',
      label: copy.totalRequests,
      value: fmt.integer(data?.requests ?? null),
    },
    {
      id: 'tokens',
      label: copy.realTokens,
      value: fmt.kpiTokens(data?.tokens ?? null),
      tip: tokenTip,
      sub: data && data.tokenCoverage < data.requests
        ? `${fmt.integer(data.tokenCoverage)}/${fmt.integer(data.requests)} ${copy.recorded}`
        : undefined,
    },
    {
      id: 'hitRate',
      label: copy.cacheRate,
      value: fmt.percent(data?.hitRate ?? null),
      tip: copy.cacheHint,
      sub: data && data.cacheCoverage > 0 && data.cacheCoverage < data.requests
        ? `${fmt.integer(data.cacheCoverage)}/${fmt.integer(data.requests)} ${copy.recorded}`
        : undefined,
    },
  ]

  const chartTitleMap: Record<Metric, string> = {
    cost: copy.chartCost,
    requests: copy.chartRequests,
    tokens: copy.chartTokens,
    hitRate: copy.chartCacheRate,
  }

  const axisFormat = (value: number): string => {
    if (metric === 'tokens') return fmt.axisTokens(value)
    if (metric === 'cost') return value === 0 ? '$0' : fmt.cost(value)
    if (metric === 'hitRate') return fmt.percent(value)
    return fmt.integer(value)
  }

  const values = trend?.map(item => item[metric] ?? 0) ?? []
  const maximum = Math.max(0, ...values)
  const scale = niceScale(maximum, metric)
  const count = range.ends.length
  const wideStride = range.grain === 'hourly' ? 1 : count <= 10 ? 1 : count <= 16 ? 2 : 3
  const mediumStride = range.grain === 'hourly' ? 2 : count <= 10 ? 1 : count <= 16 ? 2 : 5
  const narrowStride = range.grain === 'hourly' ? 4 : count <= 10 ? 2 : count <= 16 ? 3 : 6

  const hoveredItem = hovered !== null ? trend?.[hovered] : undefined

  return <section className="dul-card dul-overview-card" aria-label={copy.overview}>
    <div className="dul-kpi-grid" role="tablist" aria-label={copy.trend}>
      {kpis.map(item => {
        const active = metric === item.id
        return <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={active}
          className={active ? 'dul-kpi is-active' : 'dul-kpi'}
          onClick={() => {
            onSelectMetric(item.id)
            if (collapsed) onToggleCollapse()
          }}
        >
          <span className="dul-kpi-label">
            {item.label}
            {item.tip && <HelpBadge tip={item.tip} />}
          </span>
          <strong className="dul-kpi-value">{item.value}</strong>
          {item.sub && <span className="dul-kpi-sub">{item.sub}</span>}
        </button>
      })}
    </div>

    <div className="dul-card-divider">
      <button
        type="button"
        className="dul-collapse-btn"
        aria-expanded={!collapsed}
        aria-label={collapsed ? copy.expandChart : copy.collapseChart}
        title={collapsed ? copy.expandChart : copy.collapseChart}
        onClick={onToggleCollapse}
      >
        <ChevronDownIcon rotated={collapsed} />
      </button>
    </div>

    {!collapsed && <div className="dul-chart-body">
      <div className="dul-chart-head">
        <div className="dul-chart-title">
          <h2>{chartTitleMap[metric]}</h2>
          <span className="dul-dot-sep" aria-hidden="true">·</span>
          <span>{copy[range.grain]}</span>
        </div>
        {bucket !== null && <button
          type="button"
          className="dul-chip-clear"
          aria-label={copy.clearBucket}
          onClick={() => onSelectBucket(null)}
        >
          <span>{bucketLabel(range, bucket, fmt, true)}</span>
          <span aria-hidden="true">×</span>
        </button>}
      </div>

      <div className="dul-plot" style={{ '--dul-buckets': count } as CSSProperties}>
        <div className="dul-axis" aria-hidden="true">
          <span>{maximum || metric === 'hitRate' ? axisFormat(scale) : missing}</span>
          <span>{maximum || metric === 'hitRate' ? axisFormat(scale / 2) : missing}</span>
          <span>{metric === 'hitRate' ? '0%' : '0'}</span>
        </div>
        <div className="dul-plot-main" onMouseLeave={() => setHovered(null)}>
          {hovered !== null && hoveredItem && hoveredItem.requests > 0 && <div
            className="dul-tooltip"
            style={{
              left: `${Math.min(86, Math.max(14, ((hovered + 0.5) / count) * 100))}%`,
            }}
          >
            <div className="dul-tooltip-title">{bucketLabel(range, hovered, fmt, true)}</div>
            <dl className="dul-tooltip-grid">
              <div><dt>{copy.chartTokens}</dt><dd>{fmt.kpiTokens(hoveredItem.tokens)}</dd></div>
              <div><dt>{copy.cost}</dt><dd>{fmt.cost(hoveredItem.cost, true)}</dd></div>
              <div><dt>{copy.requests}</dt><dd>{fmt.integer(hoveredItem.requests)}</dd></div>
              <div><dt>{copy.cacheRate}</dt><dd>{fmt.percent(hoveredItem.hitRate)}</dd></div>
            </dl>
          </div>}
          <div className={bucket !== null ? 'dul-bars has-selection' : 'dul-bars'}>
            {range.ends.map((end, index) => {
              const item = trend?.[index]
              const value = item?.[metric] ?? null
              const pct = value !== null && scale > 0 ? Math.min(100, (value / scale) * 100) : 0
              const hasValue = Boolean(item?.requests) && value !== null && value > 0
              const height = hasValue ? `max(3px, ${pct.toFixed(2)}%)` : '0%'
              const label = `${bucketLabel(range, index, fmt, true)} · ${chartTitleMap[metric]} ${value === null ? missing : axisFormat(value)}`
              return <button
                key={end}
                type="button"
                className={bucket === index ? 'dul-bar is-selected' : 'dul-bar'}
                aria-pressed={bucket === index}
                aria-label={label}
                disabled={!item?.requests}
                onMouseEnter={() => setHovered(index)}
                onFocus={() => setHovered(index)}
                onClick={() => onSelectBucket(bucket === index ? null : index)}
              >
                <span className="dul-bar-fill" style={{ height }} />
              </button>
            })}
          </div>
          <div className="dul-ticks" aria-hidden="true">
            {range.ends.map((end, index) => <span
              key={end}
              data-wide={index % wideStride === 0}
              data-medium={index % mediumStride === 0}
              data-narrow={index % narrowStride === 0}
            >{bucketLabel(range, index, fmt)}</span>)}
          </div>
        </div>
      </div>
    </div>}
  </section>
}

function RequestCostDetails({ cost, copy, fmt }: { cost: CostBreakdown; copy: Copy; fmt: Formats }) {
  return <section className="dul-request-cost">
    <h3>{copy.costDetails}{cost.period !== 'standard' && <small>{copy[cost.period]}</small>}</h3>
    <dl>{rateFields.map(field => <div key={field}><dt>{copy[field]}</dt><dd>{fmt.cost(cost[field], true)}</dd></div>)}</dl>
  </section>
}

function StatusPill({ status, copy }: { status: RequestStatus; copy: Copy }) {
  return <span className={`dul-status-pill dul-status-${status}`}>{copy[status]}</span>
}

function RequestTable({
  rows, sameDay, visibleColumns, expanded, onExpand, copy, fmt, openSession,
}: {
  rows: RequestRow[]
  sameDay: boolean
  visibleColumns: readonly OptionalColumn[]
  expanded: string | null
  onExpand(key: string | null): void
  copy: Copy
  fmt: Formats
  openSession(id: string): void
}) {
  const has = (col: OptionalColumn) => visibleColumns.includes(col)

  const allHeaders: { id: OptionalColumn; label: ReactNode }[] = [
    { id: 'provider', label: copy.provider },
    { id: 'model', label: copy.model },
    { id: 'cost', label: copy.cost },
    { id: 'input', label: copy.input },
    { id: 'output', label: copy.output },
    { id: 'cacheRead', label: copy.cacheHit },
    { id: 'cacheWrite', label: copy.cacheWrite },
    { id: 'tokens', label: copy.totalTokens },
    { id: 'speed', label: <span className="dul-th-help">{copy.speed}<HelpBadge tip={copy.speedHint} /></span> },
    { id: 'firstToken', label: <span className="dul-th-help">{copy.firstToken}<HelpBadge tip={copy.firstTokenHint} /></span> },
    { id: 'duration', label: copy.duration },
    { id: 'status', label: copy.status },
  ]
  const headerCells = allHeaders.filter(col => has(col.id))

  const colSpan = 1 + headerCells.length

  return <table className="dul-table">
    <thead>
      <tr>
        <th scope="col">{copy.time}</th>
        {headerCells.map(col => <th key={col.id} scope="col">{col.label}</th>)}
      </tr>
    </thead>
    <tbody>
      {rows.map(row => {
        const key = `${row.sessionId}:${row.seq}`
        const isOpen = expanded === key
        const prompt = row.tokens !== null && row.output !== null ? row.tokens - row.output : null
        const rowHitRate = prompt && prompt > 0 && row.cacheRead !== null ? row.cacheRead / prompt : null
        const extras: [string, ReactNode][] = [
          [copy.status, <StatusPill key="status" status={row.status} copy={copy} />],
          [copy.totalTokens, fmt.integer(row.tokens)],
          [copy.cacheWrite, fmt.integer(row.cacheWrite)],
          [copy.cacheRate, fmt.percent(rowHitRate)],
          [copy.attempt, fmt.integer(row.attempt)],
          [copy.duration, fmt.seconds(row.durationMs)],
        ]

        return <Fragment key={key}>
          <tr className={isOpen ? 'dul-row-clickable is-open' : 'dul-row-clickable'} onClick={() => onExpand(isOpen ? null : key)}>
            <td className="dul-time-cell">
              <button
                type="button"
                className="dul-disclosure"
                aria-expanded={isOpen}
                onClick={event => { event.stopPropagation(); onExpand(isOpen ? null : key) }}
              >
                <span className="dul-disclosure-arrow" aria-hidden="true" />
                <span className="dul-num-text">{fmt.rowTime(row.time, sameDay)}</span>
              </button>
              {!has('status') && row.status !== 'success' && <StatusPill status={row.status} copy={copy} />}
            </td>
            {has('provider') && <td>
              <span className="dul-provider-cell" title={row.provider ?? copy.unknown}>
                {row.provider ?? copy.unknown}
              </span>
            </td>}
            {has('model') && <td className="dul-mono" title={row.model ?? copy.unknown}>
              <span className="dul-model-cell">{row.model ?? copy.unknown}</span>
            </td>}
            {has('cost') && <td className="dul-cost-cell">{fmt.cost(row.cost, true)}</td>}
            {has('input') && <td className="dul-num-text">{fmt.cellTokens(row.input)}</td>}
            {has('output') && <td className="dul-num-text">{fmt.cellTokens(row.output)}</td>}
            {has('cacheRead') && <td className="dul-num-text">{fmt.cellTokens(row.cacheRead)}</td>}
            {has('cacheWrite') && <td className="dul-num-text">{fmt.cellTokens(row.cacheWrite)}</td>}
            {has('tokens') && <td className="dul-num-text">{fmt.cellTokens(row.tokens)}</td>}
            {has('speed') && <td className="dul-num-text">{fmt.speed(row.tokensPerSecond)}</td>}
            {has('firstToken') && <td className="dul-num-text">{fmt.seconds(row.firstTokenMs)}</td>}
            {has('duration') && <td className="dul-num-text">{fmt.seconds(row.durationMs)}</td>}
            {has('status') && <td><StatusPill status={row.status} copy={copy} /></td>}
          </tr>
          {isOpen && <tr className="dul-expanded">
            <td colSpan={colSpan}>
              <div className="dul-inspector">
                <div>
                  <dl>{extras.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
                  {row.costBreakdown && <RequestCostDetails cost={row.costBreakdown} copy={copy} fmt={fmt} />}
                </div>
                <button type="button" className="dul-open-session" onClick={() => openSession(row.sessionId)}>
                  {copy.openSession}
                </button>
              </div>
            </td>
          </tr>}
        </Fragment>
      })}
    </tbody>
  </table>
}

function GroupTable({
  rows, view, copy, fmt, onDrillDown,
}: {
  rows: GroupRow[]
  view: 'models' | 'providers'
  copy: Copy
  fmt: Formats
  onDrillDown(target: { provider: string | null; model: string | null }): void
}) {
  return <table className="dul-table">
    <thead>
      <tr>
        {view === 'models' && <th scope="col">{copy.model}</th>}
        <th scope="col">{copy.provider}</th>
        <th scope="col">{copy.requests}</th>
        <th scope="col">{copy.cost}</th>
        <th scope="col">{copy.realTokens}</th>
        <th scope="col">{copy.input}</th>
        <th scope="col">{copy.output}</th>
        <th scope="col">{copy.cacheHit}</th>
        <th scope="col">{copy.cacheRate}</th>
      </tr>
    </thead>
    <tbody>
      {rows.map(({ provider, model, totals }) => {
        const clickable = view === 'providers' ? provider !== null : (model !== null || provider !== null)
        return <tr
          key={JSON.stringify([provider, model])}
          className={clickable ? 'dul-row-clickable' : undefined}
          title={clickable ? copy.filterByRow : undefined}
          onClick={clickable ? () => onDrillDown({ provider, model: view === 'models' ? model : null }) : undefined}
        >
          {view === 'models' && <td className="dul-mono" title={model ?? copy.unknown}>
            <span className="dul-model-cell">{model ?? copy.unknown}</span>
          </td>}
          <td>
            <span className="dul-provider-cell" title={provider ?? copy.unknown}>
              {provider ?? copy.unknown}
            </span>
          </td>
          <td className="dul-num-text">{fmt.integer(totals.requests)}</td>
          <td className="dul-cost-cell">
            {fmt.cost(totals.cost)}
            {totals.priced > 0 && totals.priced < totals.requests && <span className="dul-cell-sub">
              {fmt.integer(totals.priced)}/{fmt.integer(totals.requests)}
            </span>}
          </td>
          <td className="dul-num-text">{fmt.kpiTokens(totals.tokens)}</td>
          <td className="dul-num-text">{fmt.cellTokens(totals.input)}</td>
          <td className="dul-num-text">{fmt.cellTokens(totals.output)}</td>
          <td className="dul-num-text">{fmt.cellTokens(totals.cacheRead)}</td>
          <td className="dul-num-text">{fmt.percent(totals.hitRate)}</td>
        </tr>
      })}
    </tbody>
  </table>
}

export function UsagePage({ query, pricing, copy, language, openSession }: Props) {
  const fmt = useMemo(() => formats(language), [language])
  const [initialPrefs] = useState(loadPrefs)
  const [initialSession] = useState(loadSessionState)
  const [now, refresh] = useState(() => new Date())
  const [period, setPeriod] = useState<Period>(initialPrefs.period)
  const range = useMemo(() => timeRange(period, now), [period, now])
  const [provider, setProvider] = useState<string | null>(initialSession.provider)
  const [model, setModel] = useState<string | null>(initialSession.model)
  const [status, setStatus] = useState<RequestStatus | null>(initialSession.status)
  const [metric, setMetric] = useState<Metric>(initialPrefs.metric)
  const [chartCollapsed, setChartCollapsed] = useState(initialPrefs.chartCollapsed)
  const [bucket, setBucket] = useState<number | null>(initialSession.bucket)
  const [view, setView] = useState<DetailView>(initialPrefs.view)
  const [page, setPage] = useState(initialSession.page)
  const [expanded, setExpanded] = useState<string | null>(initialSession.expanded)
  const [pricingOpen, setPricingOpen] = useState(false)
  const [visibleColumns, setVisibleColumns] = useState<OptionalColumn[]>(initialPrefs.columns)
  const [result, setResult] = useState<ReadResult>()

  const safeBucket = bucket !== null && bucket < range.ends.length ? bucket : null

  useEffect(() => {
    savePrefs({ period, metric, chartCollapsed, view, columns: visibleColumns })
  }, [period, metric, chartCollapsed, view, visibleColumns])

  useEffect(() => {
    saveSessionState({ provider, model, status, bucket: safeBucket, page, expanded })
  }, [provider, model, status, safeBucket, page, expanded])

  const input: Query = useMemo(() => ({
    start: range.start,
    ends: range.ends,
    provider,
    model,
    status,
    bucket: safeBucket,
    view,
    page,
  }), [range, provider, model, status, safeBucket, view, page])

  useEffect(() => {
    if (pricingOpen) return
    let active = true
    void Promise.resolve().then(() => query(input)).then(
      snapshot => { if (active) setResult({ input, snapshot }) },
      () => { if (active) setResult({ input, snapshot: null }) },
    )
    return () => { active = false }
  }, [input, query, pricingOpen])

  const lastInput = result?.input
  const sameScope = lastInput?.start === input.start
    && lastInput.ends.at(-1) === input.ends.at(-1)
    && lastInput.provider === provider
    && (lastInput.model ?? null) === model
  const snapshot = sameScope ? result?.snapshot ?? undefined : undefined
  const detail = lastInput === input ? snapshot : undefined
  const loading = !pricingOpen && lastInput !== input
  const error = !loading && !snapshot
  const providerOptions = snapshot?.providers ?? result?.snapshot?.providers ?? []
  const modelOptions = snapshot?.models ?? result?.snapshot?.models ?? []
  const tabCounts = snapshot?.counts
  const viewLabels: Record<DetailView, string> = {
    requests: copy.details,
    providers: copy.providers,
    models: copy.models,
  }
  const offset = detail ? detail.details.page * pageSize : 0

  function updateColumns(next: OptionalColumn[]) {
    setVisibleColumns(next)
  }

  function applyRoute(next: { provider: string | null; model: string | null }) {
    setProvider(next.provider)
    setModel(next.model)
    setBucket(null)
    setPage(0)
  }

  return <div className="dsh-usage-ledger" aria-label={copy.title}>
    <div className="dul-content">
      <h1 className="dul-sr-only">{copy.title}</h1>
      <header className="dul-toolbar">
        {pricingOpen ? <>
          <div className="dul-toolbar-left">
            <button type="button" className="dul-control" onClick={() => {
              setPricingOpen(false)
              refresh(new Date())
            }}>
              <BackIcon />
              <span>{copy.usageView}</span>
            </button>
          </div>
          <span className="dul-meta">{[copy.scope, fmt.zone].filter(Boolean).join(' · ')}</span>
        </> : <>
          <div className="dul-toolbar-left">
            <PeriodPopover
              value={period}
              copy={copy}
              onChange={next => {
                setPeriod(next)
                setBucket(null)
                setPage(0)
              }}
            />

            <RouteFilterPopover
              providers={providerOptions}
              models={modelOptions}
              provider={provider}
              model={model}
              copy={copy}
              onChange={applyRoute}
            />

            {(provider !== null || model !== null) && <button
              type="button"
              className="dul-chip-clear"
              onClick={() => applyRoute({ provider: null, model: null })}
            >
              <span>{copy.clearFilters}</span>
              <span aria-hidden="true">×</span>
            </button>}
          </div>

          <div className="dul-toolbar-right">
            <button
              type="button"
              className="dul-icon-btn"
              title={copy.refresh}
              aria-label={copy.refresh}
              disabled={loading}
              onClick={() => { setBucket(null); setPage(0); refresh(new Date()) }}
            >
              <RefreshIcon spinning={loading} />
            </button>
            <button type="button" className="dul-control" onClick={() => setPricingOpen(true)}>
              <TagIcon />
              <span>{copy.pricing}</span>
            </button>
          </div>
        </>}
      </header>

      {pricingOpen ? <PricingPanel actions={pricing} copy={copy} language={language} />
        : error ? <div className="dul-card dul-notice-card" role="alert">{copy.loadError}</div> : <>
          {snapshot && snapshot.unreadableSessions > 0 && <p className="dul-notice-banner" role="status">
            {copy.partialPrefix}{fmt.integer(snapshot.unreadableSessions)}{copy.partialSuffix}
          </p>}

          <OverviewChartCard
            data={snapshot?.overview}
            trend={snapshot?.trend}
            range={range}
            metric={metric}
            collapsed={chartCollapsed}
            bucket={safeBucket}
            copy={copy}
            fmt={fmt}
            onSelectMetric={setMetric}
            onToggleCollapse={() => setChartCollapsed(flag => !flag)}
            onSelectBucket={index => { setBucket(index); setPage(0) }}
          />

          <section className="dul-card dul-details-card" aria-label={copy.details} aria-busy={loading}>
            <div className="dul-details-head">
              <div className="dul-tabs" role="tablist" aria-label={copy.details}>
                {views.map(item => {
                  const active = view === item
                  const count = tabCounts?.[item]
                  return <button
                    key={item}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={active ? 'dul-tab is-active' : 'dul-tab'}
                    onClick={() => { setView(item); setPage(0) }}
                  >
                    <span>{viewLabels[item]}</span>
                    {count !== undefined && <span className="dul-tab-badge">{fmt.integer(count)}</span>}
                  </button>
                })}
              </div>

              <div className="dul-details-actions">
                {safeBucket !== null && <button
                  type="button"
                  className="dul-chip-clear"
                  aria-label={copy.clearBucket}
                  onClick={() => { setBucket(null); setPage(0) }}
                >
                  <span>{bucketLabel(range, safeBucket, fmt, true)}</span>
                  <span aria-hidden="true">×</span>
                </button>}
                {view === 'requests' && <>
                  <StatusFilterPopover
                    value={status}
                    copy={copy}
                    onChange={next => { setStatus(next); setPage(0) }}
                  />
                  <span className="dul-vsep" aria-hidden="true" />
                  <ColumnsPopover visible={visibleColumns} copy={copy} onChange={updateColumns} />
                </>}
              </div>
            </div>

            {!detail ? <p className="dul-empty" role="status">{snapshot ? copy.loadingDetails : copy.loading}</p>
              : detail.detailRowCount === 0 ? <p className="dul-empty">{copy.empty}</p> : <>
                <div className="dul-table-scroll" role="region" aria-label={viewLabels[view]} tabIndex={0}>
                  {detail.details.view === 'requests'
                    ? <RequestTable
                      rows={detail.details.rows}
                      sameDay={period === 'today'}
                      visibleColumns={visibleColumns}
                      expanded={expanded}
                      onExpand={setExpanded}
                      copy={copy}
                      fmt={fmt}
                      openSession={openSession}
                    />
                    : <GroupTable
                      rows={detail.details.rows}
                      view={detail.details.view}
                      copy={copy}
                      fmt={fmt}
                      onDrillDown={target => {
                        applyRoute(target)
                        setView('requests')
                      }}
                    />}
                </div>

                <footer className="dul-card-footer">
                  <span className="dul-meta" aria-live="polite">
                    {view === 'requests'
                      ? `${fmt.integer(offset + 1)}–${fmt.integer(offset + detail.details.rows.length)} / ${fmt.integer(detail.detailCount)} ${copy.countSuffix}`
                      : `${fmt.integer(detail.detailRowCount)} ${copy.rowSuffix} · ${fmt.integer(detail.detailCount)} ${copy.countSuffix}`}
                  </span>
                  <div className="dul-footer-right">
                    <span className="dul-meta dul-zone-meta">{[copy.scope, fmt.zone].filter(Boolean).join(' · ')}</span>
                    {detail.detailRowCount > pageSize && <div className="dul-pager">
                      <button
                        type="button"
                        className="dul-pager-btn"
                        disabled={detail.details.page === 0}
                        onClick={() => setPage(detail.details.page - 1)}
                      >{copy.previous}</button>
                      <button
                        type="button"
                        className="dul-pager-btn"
                        disabled={offset + pageSize >= detail.detailRowCount}
                        onClick={() => setPage(detail.details.page + 1)}
                      >{copy.next}</button>
                    </div>}
                  </div>
                </footer>
              </>}
          </section>
        </>}
    </div>
  </div>
}
