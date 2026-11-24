import { assistantStreamFirstTokenTime, lastAssistantStreamChunk, type TokenUsage } from '@deepseek-ai/dsh-llm'
import type { SessionEvent } from '@deepseek-ai/dsh-session'
import { routeId, type RequestRow } from './remote.ts'

type Route = Pick<RequestRow, 'provider' | 'model'>
type Accounting = Pick<RequestRow, 'input' | 'cacheRead' | 'cacheWrite' | 'output' | 'tokens'>
export type Attempt = Omit<RequestRow, 'cost' | 'costBreakdown'> & { prompt: number | null; pricingTime: number }

type OpenStep = {
  turn: number
  step: number
  startedAt: number | null
  attempts: number
  settled: boolean
}

function routeOf(value: { provider: unknown; model: unknown }): Route {
  return { provider: routeId.safeParse(value.provider).data ?? null, model: routeId.safeParse(value.model).data ?? null }
}

function count(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null
}

function accounting(usage: TokenUsage | undefined): Accounting {
  const input = count(usage?.inputTokens)
  const cacheRead = count(usage?.cacheReadTokens)
  const cacheWrite = count(usage?.cacheWriteTokens)
  const output = count(usage?.outputTokens)
  const reportedTotal = count(usage?.totalTokens)
  const knownTotal = (input ?? 0) + (cacheRead ?? 0) + (cacheWrite ?? 0) + (output ?? 0)
  const allBucketsKnown = input !== null && cacheRead !== null && cacheWrite !== null && output !== null
  const tokens = reportedTotal === null
    ? allBucketsKnown ? count(knownTotal) : null
    : reportedTotal >= knownTotal && (!allBucketsKnown || reportedTotal === knownTotal) ? reportedTotal : null
  return { input, cacheRead, cacheWrite, output, tokens }
}

function elapsed(start: number | null, end: number | null): number | null {
  return start === null || end === null ? null : count(end - start)
}

type RetryEvent = {
  type: 'llm/retry' | 'llm/retry-started'
  seq: number
  time: number
  data: { turn: number; step: number }
}

/** Fold stored settlements once. The fork prefix supplies a route but owns no new requests. */
export class AttemptReader {
  readonly attempts: Attempt[] = []
  private readonly sessionId: string
  private readonly inheritedCount: number
  private route: Route = { provider: null, model: null }
  private step: OpenStep | undefined
  private unsettledStatus: { turn: number; attempt: Attempt } | undefined

  constructor(sessionId: string, inheritedCount: number) {
    this.sessionId = sessionId
    this.inheritedCount = inheritedCount
  }

  accept(event: SessionEvent | RetryEvent): void {
    if (event.type === 'request/header' || event.type === 'request/context') {
      this.route = routeOf(event.type === 'request/header' ? event.data.header.config : event.data)
      return
    }
    if (event.seq < this.inheritedCount) return

    if (event.type === 'step/start') {
      this.step = { ...event.data, startedAt: event.time, attempts: 0, settled: false }
      this.unsettledStatus = undefined
      return
    }
    if (event.type === 'step/end') {
      this.step = undefined
      return
    }
    if (event.type === 'turn/end') {
      if (event.data.reason.kind === 'aborted' && this.unsettledStatus?.turn === event.data.turn) {
        this.unsettledStatus.attempt.status = 'cancelled'
      }
      this.unsettledStatus = undefined
      return
    }
    if (event.type === 'llm/retry' || event.type === 'llm/retry-started') {
      const step = this.matchStep(event.data)
      if (step === undefined) return
      if (event.type === 'llm/retry' && !step.settled) {
        // Older logs can retain the retry decision without an embedded settlement.
        this.record(event, this.route, undefined, null, 'failed', step)
      }
      this.unsettledStatus = undefined
      step.settled = false
      step.startedAt = event.type === 'llm/retry-started' ? event.time : null
      return
    }
    if (event.type !== 'assistant/attempt' && event.type !== 'assistant/message') return

    const { stream } = event.data
    const step = this.matchStep(event.data)
    const finish = lastAssistantStreamChunk(stream, 'finish')?.reason.kind
    const cancelled = finish === 'aborted' || (event.type === 'assistant/message' && event.data.interrupted)
    const status = cancelled ? 'cancelled'
      : finish === 'max-tokens' ? 'limit'
      : finish === 'error' || event.type === 'assistant/attempt' ? 'failed' : 'success'
    const usage = (event.type === 'assistant/message' ? event.data.usage : undefined)
      ?? lastAssistantStreamChunk(stream, 'usage')?.usage
    const route = event.type === 'assistant/message' ? routeOf(event.data.message.source) : this.route
    const firstTokenAt = assistantStreamFirstTokenTime(stream) ?? null
    const row = this.record(event, route, usage, firstTokenAt, status, step)
    this.unsettledStatus = event.type === 'assistant/attempt' && finish === undefined
      ? { turn: event.data.turn, attempt: row } : undefined
  }

  private matchStep({ turn, step }: { turn: number; step: number }): OpenStep | undefined {
    return this.step?.turn === turn && this.step.step === step ? this.step : undefined
  }

  private record(
    event: { seq: number; time: number },
    route: Route,
    usage: TokenUsage | undefined,
    firstTokenAt: number | null,
    status: RequestRow['status'],
    step: OpenStep | undefined,
  ): Attempt {
    const data = accounting(usage)
    const startedAt = step?.startedAt ?? null
    const decodeMs = elapsed(firstTokenAt, event.time)
    const row: Attempt = {
      sessionId: this.sessionId,
      seq: event.seq,
      time: event.time,
      pricingTime: startedAt ?? event.time,
      ...route,
      ...data,
      prompt: data.tokens === null || data.output === null ? null : data.tokens - data.output,
      status,
      attempt: step ? ++step.attempts : 1,
      durationMs: elapsed(startedAt, event.time),
      firstTokenMs: elapsed(startedAt, firstTokenAt),
      tokensPerSecond: data.output !== null && decodeMs ? 1000 * data.output / decodeMs : null,
    }
    if (step) {
      step.settled = true
      step.startedAt = null
    }
    this.attempts.push(row)
    return row
  }
}
