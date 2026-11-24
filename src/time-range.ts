export const periods = ['today', 'week', 'month', 'quarter'] as const
export type Period = typeof periods[number]
const dayCounts = { today: 1, week: 7, month: 30, quarter: 90 }

export interface TimeRange {
  start: number
  ends: number[]
  grain: 'hourly' | 'daily' | 'weekly'
}

/** Use local calendar boundaries so a day can contain 23, 24, or 25 hours. */
export function timeRange(period: Period, now: Date): TimeRange {
  const midnight = (offset: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset).getTime()
  const days = dayCounts[period]
  const start = midnight(1 - days)
  const ends: number[] = []
  if (period === 'today') {
    const end = midnight(1)
    for (let hour = start + 3_600_000; hour < end; hour += 3_600_000) ends.push(hour)
    ends.push(end)
    return { start, ends, grain: 'hourly' }
  }
  const stride = period === 'quarter' ? 7 : 1
  for (let offset = 1 - days + stride; offset < 1; offset += stride) ends.push(midnight(offset))
  ends.push(midnight(1))
  return { start, ends, grain: stride === 7 ? 'weekly' : 'daily' }
}
