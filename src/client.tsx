import { useSyncExternalStore } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-gateway/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import type { SessionId } from '@deepseek-ai/dsh-session'
import { en, zh } from './locale.ts'
import { UsagePage } from './page.tsx'
import { action, contribution, type ListedPrice, type Price, type PriceKey, type Query, type UsageSnapshot } from './remote.ts'
import styles from './style.css'

type Reply<T> = Promise<{ ok: true; value: T } | { ok: false }>

interface UsageClient {
  query(input: Query): Reply<UsageSnapshot>
  prices(): Reply<ListedPrice[]>
  savePrice(input: Price): Reply<ListedPrice[]>
  resetPrice(input: PriceKey): Reply<ListedPrice[]>
}

interface BrowserAccess {
  whenAccess(action: string, install: () => Iterable<() => void>): void
}

declare module '@deepseek-ai/cordis' {
  interface Context {
    'remote:usageLedger': UsageClient
    'remote.usageLedger': UsageClient
  }
}

export const inject = ['slots', 'layout', 'uiWorkspace', 'locale', 'remote', 'remoteAccess']
const panelId = 'usage-ledger' as MainPanelId

async function unwrap<T>(reply: Reply<T>): Promise<T> {
  const result = await reply
  if (!result.ok) throw new Error('Usage ledger request failed.')
  return result.value
}

function UsageIcon({ size }: { size: number }) {
  return <span className="dul-sidebar-icon" aria-hidden="true" style={{ width: size, height: size }}>
    <i /><i /><i />
  </span>
}

export async function apply(ctx: Context) {
  const dispose = await ctx.remote.$mount(contribution)
  ctx.effect(() => () => { void dispose() }, 'usage-ledger: remote')
  const remote = ctx.get('remote:usageLedger') ?? ctx.get('remote.usageLedger')
  if (!remote) throw new Error('Usage ledger Remote did not mount.')
  const query = (input: Query) => unwrap(remote.query(input))
  const pricing = {
    list: () => unwrap(remote.prices()),
    save: (input: Price) => unwrap(remote.savePrice(input)),
    reset: (input: PriceKey) => unwrap(remote.resetPrice(input)),
  }
  const openSession = (id: string) => ctx.uiWorkspace.openSession(id as SessionId)
  const subscribe = (update: () => void) => ctx.locale.subscribe(update)
  const getLanguage = () => ctx.locale.getSnapshot().active

  function Page() {
    const active = useSyncExternalStore(subscribe, getLanguage)
    const chinese = active === 'zh' || active.startsWith('zh-')
    return <UsagePage copy={chinese ? zh : en} language={chinese ? 'zh-CN' : 'en-US'}
      query={query} pricing={pricing} openSession={openSession} />
  }

  ctx.effect(() => {
    const element = document.createElement('style')
    element.textContent = styles
    document.head.append(element)
    return () => element.remove()
  }, 'usage-ledger: theme styles')

  // Both DSH realms use this key. The browser service owns the navigation guard.
  const access = ctx.get('remoteAccess') as unknown as BrowserAccess
  access.whenAccess(action, function* () {
    yield ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: panelId }, Page))
    yield ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
      name: 'sidebar.panellist',
      id: panelId,
      order: 1,
      label: () => ctx.locale.resolveText({ zh: zh.title, en: en.title }),
    }, UsageIcon))
  })
}
