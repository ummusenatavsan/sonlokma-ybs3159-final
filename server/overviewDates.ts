import { overviewPresets } from '../src/domain/overview.ts'

const dayMs = 86_400_000
export const coverageStart = '2026-01-01'
export const demoAnalysisAsOf = '2026-12-24T12:00:00+03:00'
const dayStamp = (day: string) => Date.parse(day + 'T00:00:00+03:00')
export const localDay = (time: number) => new Date(time + 10_800_000).toISOString().slice(0, 10)
const move = (day: string, count: number) => localDay(dayStamp(day) + count * dayMs)

export type Window = { from: string; to: string; start: number; end: number; partial: boolean }
function windowOf(from: string, to: string, cutoff: number): Window {
  const end = Math.min(dayStamp(move(to, 1)), cutoff)
  return { from, to, start: dayStamp(from), end, partial: end < dayStamp(move(to, 1)) }
}

export function readOverviewRange(params: URLSearchParams, analysisAsOf = demoAnalysisAsOf) {
  const cutoff = Date.parse(analysisAsOf)
  const today = localDay(cutoff)
  const monthStart = today.slice(0, 7) + '-01'
  const priorEnd = move(monthStart, -1)
  const preset = params.get('preset') ?? 'all'
  if (!Object.hasOwn(overviewPresets, preset)) return null
  let from = coverageStart
  let to = today
  if (preset === 'week') from = move(today, -6)
  if (preset === 'month') from = move(today, -29)
  if (preset === 'current') from = monthStart
  if (preset === 'previous') {
    from = priorEnd.slice(0, 7) + '-01'
    to = priorEnd
  }
  if (preset === 'custom') {
    from = params.get('from') ?? ''
    to = params.get('to') ?? ''
  }
  const valid = (value: string) => /^20\d{2}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(dayStamp(value)) && localDay(dayStamp(value)) === value
  if (!valid(from) || !valid(to) || from < coverageStart || to > today || from > to) return null

  const range = windowOf(from, to, cutoff)
  const days = Math.round((dayStamp(to) - range.start) / dayMs) + 1
  const priorStart = move(from, -days)
  const priorTo = move(from, -1)
  const endOffset = dayStamp(move(to, 1)) - range.end
  const compare = priorStart < coverageStart || params.get('compare') === '0'
    ? null : windowOf(priorStart, priorTo, range.start - endOffset)
  return { range, compare }
}

export function buckets(range: Window, granularity: 'month' | 'week' | 'day'): Window[] {
  const result: Window[] = []
  let date = range.from
  while (date <= range.to) {
    const month = Number(date.slice(5, 7))
    const monthEnd = localDay(Date.UTC(Number(date.slice(0,4)), month, 0))
    const last = granularity === 'month' ? monthEnd : move(date, granularity === 'week' ? 6 : 0)
    const to = last > range.to ? range.to : last
    result.push(windowOf(date, to, range.end))
    date = move(to, 1)
  }
  return result
}
