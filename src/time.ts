import { DateTime as DT } from 'luxon'
import type { EventItem, Prefs, Task, Tx } from './model.ts'
export type Period = 'day' | 'week' | 'month' | 'year'
export const periods: Period[] = ['day', 'week', 'month', 'year']
export const iso = (d: DT) => d.toISODate()!
export const local = (d: DT) => d.toFormat("yyyy-MM-dd'T'HH:mm")
export const money = (value: number, p: Prefs) =>
  new Intl.NumberFormat(p.currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency: p.currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value)
export const fmt = (s: string, p: Prefs) =>
  DT.fromISO(s, { zone: p.zone }).toFormat(p.format + (s.includes('T') ? ' · h:mm a' : ''))
export function range(date: string, period: Period) {
  const start = DT.fromISO(date, { zone: 'utc' }).startOf(period)
  const end = start.endOf(period)
  return Array.from({ length: Math.round(end.startOf('day').diff(start, 'days').days) + 1 }, (_, i) =>
    iso(start.plus({ days: i })),
  )
}
export function totals(rows: Tx[]) {
  const sum = (type: string) =>
    rows.reduce((n, r) => n + (r.type === type ? Math.round(r.amount * 100) : 0), 0) / 100
  return { income: sum('Income'), expense: sum('Expense') }
}
type Schedule = Pick<Task, 'repeat' | 'interval'>
function distance(a: string, b: string, s: Schedule) {
  const months = ['Yearly', 'Monthly'].includes(s.repeat)
  const diff = months
    ? (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + +b.slice(5, 7) - +a.slice(5, 7)
    : (Date.parse(b) - Date.parse(a)) / 86400000
  return diff / (s.interval * (s.repeat === 'Weekly' ? 7 : s.repeat === 'Yearly' ? 12 : 1))
}
export function occurs(start: string, day: string, s: Schedule) {
  if (start === day) return true
  if (!start || day < start || s.repeat === 'Once' || !Number.isInteger(distance(start, day, s)))
    return false
  if (s.repeat === 'Daily' || s.repeat === 'Weekly') return true
  const monthEnd = new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7), 0)).getUTCDate()
  return +day.slice(8) === Math.min(monthEnd, +start.slice(8))
}
export const due = (t: Task, d: string) =>
  !!t.log[d] || ((!t.archived || d < t.archived) && occurs(t.start, d, t))
export const outcome = (t: Task, d: string, today: string) =>
  t.log[d] || (d < today ? 'Missed' : 'Pending')
export function streak(t: Task, today: string) {
  let longest = 0,
    current = 0,
    previous = ''
  for (const day of Object.keys(t.log).sort()) {
    if (day > today || t.log[day] !== 'Completed') continue
    current =
      previous &&
      iso(advance(DT.fromISO(t.start), t, Math.floor(distance(t.start, previous, t)) + 1)) === day
        ? current + 1
        : 1
    longest = Math.max(longest, current)
    previous = day
  }
  if (
    previous &&
    t.repeat !== 'Once' &&
    iso(advance(DT.fromISO(t.start), t, Math.floor(distance(t.start, previous, t)) + 1)) < today
  )
    current = 0
  return { current, longest }
}
function advance(a: DT, s: Schedule, n: number) {
  const i = n * s.interval
  return a.plus(
    s.repeat === 'Daily'
      ? { days: i }
      : s.repeat === 'Weekly'
        ? { weeks: i }
        : s.repeat === 'Monthly'
          ? { months: i }
          : { years: i },
  )
}
export function occurrence(x: EventItem, now: DT) {
  const start = DT.fromISO(x.date, { zone: now.zone })
  if (!x.date || x.repeat === 'Once' || x.done) return start
  const after = x.after ? DT.fromISO(x.after, { zone: now.zone }) : start
  const target = after > now ? after : now
  let i = Math.max(0, Math.floor(distance(x.date.slice(0, 10), iso(target), x)))
  let next = advance(start, x, i)
  if (next < target) next = advance(start, x, ++i)
  return next
}
export function eventClock(p: Prefs) {
  const now = () => DT.now().setZone(p.zone)
  return {
    previews: p.previews,
    now: () => local(now()),
    next: (x: EventItem) => (x.date ? +occurrence(x, now()) : Infinity),
    display: (t: number) => DT.fromMillis(t, { zone: p.zone }).toFormat(p.format + ' · h:mm a'),
    advance: (x: EventItem) => local(occurrence(x, occurrence(x, now()).plus({ seconds: 1 }))),
  }
}
