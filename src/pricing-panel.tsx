import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Copy } from './locale.ts'
import { priceSchema, rateFields, type ListedPrice, type Price, type PriceKey } from './remote.ts'

export interface PricingActions {
  list(): Promise<ListedPrice[]>
  save(price: Price): Promise<ListedPrice[]>
  reset(key: PriceKey): Promise<ListedPrice[]>
}

const missing = '—'

function PriceEditor({ initial, copy, busy, onSave, onCancel }: {
  initial: ListedPrice | null
  copy: Copy
  busy: boolean
  onSave(price: Price): void
  onCancel(): void
}) {
  const [model, setModel] = useState(initial?.model ?? '')
  const [provider, setProvider] = useState(initial?.provider ?? '')
  const [tariff, setTariff] = useState<Price['tariff']>(initial?.tariff ?? 'fixed')
  const [rates, setRates] = useState({
    input: String(initial?.input ?? ''),
    output: String(initial?.output ?? ''),
    cacheRead: String(initial?.cacheRead ?? ''),
    cacheWrite: String(initial?.cacheWrite ?? ''),
  })
  const [invalid, setInvalid] = useState(false)
  const firstField = useRef<HTMLInputElement>(null)
  useEffect(() => { firstField.current?.focus() }, [])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const number = (field: typeof rateFields[number]) => rates[field].trim() ? Number(rates[field]) : null
    const input = priceSchema.safeParse({
      model: model.trim(), provider: provider.trim() || null, tariff,
      input: number('input'), output: number('output'), cacheRead: number('cacheRead'), cacheWrite: number('cacheWrite'),
    })
    setInvalid(!input.success)
    if (input.success) onSave(input.data)
  }

  return <form className="dul-price-editor" onSubmit={submit}>
    <h3>{initial ? copy.editPrice : copy.addPrice}</h3>
    <div className="dul-price-identity">
      <label>
        {copy.modelId}
        <input ref={initial ? undefined : firstField} type="text" required value={model}
          maxLength={160} readOnly={Boolean(initial)} onChange={event => setModel(event.target.value)} />
      </label>
      <label>
        {copy.providerId}
        <input type="text" value={provider} maxLength={160} placeholder={copy.allProviders}
          readOnly={Boolean(initial)} onChange={event => setProvider(event.target.value)} />
      </label>
      <label>
        {copy.tariff}
        <select value={tariff} onChange={event => setTariff(event.target.value as Price['tariff'])}>
          <option value="fixed">{copy.fixed}</option>
          <option value="deepseek">{copy.deepseek}</option>
        </select>
      </label>
    </div>
    <div className="dul-price-rates">
      {rateFields.map(field => <label key={field}>
        {copy[field]}
        <input ref={initial && field === 'input' ? firstField : undefined}
          type="number" inputMode="decimal" min="0" max="1000000" step="any"
          required={field === 'input' || field === 'output'} value={rates[field]}
          onChange={event => setRates({ ...rates, [field]: event.target.value })} />
      </label>)}
    </div>
    {invalid && <p className="dul-failed" role="alert">{copy.priceInvalid}</p>}
    <div className="dul-price-actions">
      <button type="submit" disabled={busy}>{copy.save}</button>
      <button type="button" disabled={busy} onClick={onCancel}>{copy.cancel}</button>
    </div>
  </form>
}

export function PricingPanel({ actions, copy, language }: { actions: PricingActions; copy: Copy; language: string }) {
  const [prices, setPrices] = useState<ListedPrice[] | null>()
  const [retry, setRetry] = useState(0)
  const [search, setSearch] = useState('')
  const [editor, setEditor] = useState<{ initial: ListedPrice | null } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const format = new Intl.NumberFormat(language, { maximumFractionDigits: 8 })

  useEffect(() => {
    let active = true
    void actions.list().then(
      result => { if (active) setPrices(result) },
      () => { if (active) setPrices(null) },
    )
    return () => { active = false }
  }, [actions, retry])

  async function update(operation: () => Promise<ListedPrice[]>) {
    setBusy(true)
    setError(false)
    try {
      setPrices(await operation())
      setEditor(null)
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  const needle = search.trim().toLowerCase()
  const visible = prices?.filter(price =>
    price.model.toLowerCase().includes(needle) || (price.provider?.toLowerCase().includes(needle) ?? false))

  return <section className="dul-card dul-pricing" aria-label={copy.modelPrices}>
    <div className="dul-pricing-head">
      <div>
        <h2>{copy.modelPrices}</h2>
        <p className="dul-meta">{copy.ratesLabel}</p>
      </div>
      {prices && <div className="dul-filters">
        <input type="search" aria-label={copy.searchPrices} placeholder={copy.searchPrices}
          value={search} onChange={event => setSearch(event.target.value)} />
        <button type="button" className="dul-control" disabled={busy} onClick={() => setEditor({ initial: null })}>{copy.addPrice}</button>
      </div>}
    </div>
    <p className="dul-meta dul-pricing-note">{copy.deepSeekRates}</p>
    {prices === undefined && <p className="dul-empty" role="status">{copy.pricesLoading}</p>}
    {prices === null && <div className="dul-notice">
      <p role="alert">{copy.pricesError}</p>
      <button type="button" onClick={() => { setPrices(undefined); setRetry(retry + 1) }}>{copy.refresh}</button>
    </div>}
    {editor && <PriceEditor key={JSON.stringify([editor.initial?.provider, editor.initial?.model])}
      initial={editor.initial} copy={copy} busy={busy}
      onSave={price => { void update(() => actions.save(price)) }}
      onCancel={() => { setEditor(null); setError(false) }} />}
    {error && <p className="dul-failed" role="alert">{copy.priceSaveError}</p>}
    {visible && (visible.length ? <div className="dul-table-scroll" role="region" aria-label={copy.modelPrices} tabIndex={0}>
      <table className="dul-table">
        <thead><tr>
          <th scope="col">{copy.route}</th>
          {rateFields.map(field => <th key={field} scope="col" className="dul-num">{copy[field]}</th>)}
          <th scope="col">{copy.tariff}</th>
          <th scope="col"><span className="dul-sr-only">{copy.editPrice}</span></th>
        </tr></thead>
        <tbody>{visible.map(row => <tr key={JSON.stringify([row.provider, row.model])}>
          <td>
            <span className="dul-route dul-mono" title={row.model}>{row.model}</span>
            <span className="dul-provider" title={row.provider ?? copy.allProviders}>{row.provider ?? copy.allProviders}</span>
          </td>
          {rateFields.map(field => <td key={field} className="dul-num">
            {row[field] === null ? missing : format.format(row[field])}
          </td>)}
          <td>
            {copy[row.tariff]}
            <span className="dul-provider">{copy[row.source]}</span>
          </td>
          <td>
            <div className="dul-price-actions">
              <button type="button" disabled={busy} onClick={() => setEditor({ initial: row })}>{copy.edit}</button>
              {row.source === 'custom' && <button type="button" disabled={busy} onClick={() => {
                void update(() => actions.reset({ provider: row.provider, model: row.model }))
              }}>{copy.resetPrice}</button>}
            </div>
          </td>
        </tr>)}</tbody>
      </table>
    </div> : <p className="dul-empty">{copy.noPricesFound}</p>)}
  </section>
}
