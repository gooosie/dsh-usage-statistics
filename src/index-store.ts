import type { SessionId } from '@deepseek-ai/dsh-session'
import type { SessionPersistence, SessionPersistenceSnapshot } from '@deepseek-ai/dsh-session-persistence'
import { AttemptReader, type Attempt } from './attempts.ts'

type Entry = {
  revision: SessionPersistenceSnapshot['revision']
  attempts: Promise<readonly Attempt[]>
}

/** Cache only extracted measurements, keyed by the persistence backend's revision. */
export class UsageIndex {
  private readonly entries = new Map<SessionId, Entry>()
  private readonly persistence: Pick<SessionPersistence, 'list' | 'open'>

  constructor(persistence: Pick<SessionPersistence, 'list' | 'open'>) {
    this.persistence = persistence
  }

  async read(canRead: (id: SessionId) => boolean, end: number) {
    const snapshots = await this.persistence.list()
    const present = new Set(snapshots.map(({ header }) => header.id))
    for (const id of this.entries.keys()) {
      if (!present.has(id)) this.entries.delete(id)
    }
    const visible = snapshots.filter(({ header }) => header.createdAt < end && canRead(header.id))
    const attempts: Attempt[] = []
    let failures = 0
    const parallelReads = 3
    for (let start = 0; start < visible.length; start += parallelReads) {
      const batch = visible.slice(start, start + parallelReads)
      const results = await Promise.allSettled(batch.map((snapshot) => this.readSession(snapshot)))
      for (const [index, result] of results.entries()) {
        if (!canRead(batch[index].header.id)) continue
        if (result.status === 'fulfilled') {
          for (const attempt of result.value) attempts.push(attempt)
        } else failures++
      }
    }
    return { attempts, failures }
  }

  private readSession({ header, revision }: SessionPersistenceSnapshot): Promise<readonly Attempt[]> {
    const cached = this.entries.get(header.id)
    if (cached?.revision === revision) return cached.attempts
    const attempts = this.scan(header.id).catch((error: unknown) => {
      if (this.entries.get(header.id)?.attempts === attempts) this.entries.delete(header.id)
      throw error
    })
    this.entries.set(header.id, { revision, attempts })
    return attempts
  }

  private async scan(id: SessionId): Promise<readonly Attempt[]> {
    const handle = await this.persistence.open(id, 'read')
    try {
      const reader = new AttemptReader(id, handle.inheritedEventCount)
      const batchSize = 512
      for (let offset = 0; ; offset += batchSize) {
        const { events } = await handle.read(offset, batchSize)
        for (const event of events) reader.accept(event)
        if (events.length < batchSize) return reader.attempts
      }
    } finally {
      await handle.close()
    }
  }
}
