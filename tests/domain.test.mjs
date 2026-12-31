import test from 'node:test'
import assert from 'node:assert/strict'
import { DateTime as DT } from 'luxon'
import { fresh, restore, schema, merge, youtube } from '../src/model.ts'
import { occurs, occurrence, local, range, totals, streak } from '../src/time.ts'
import { csv } from '../src/reports.ts'
const monthly = { date: '2024-01-31T10:00', repeat: 'Monthly', interval: 1 }
test('recurrence uses original month-end anchor, leap years and custom intervals', () => {
  assert(occurs('2024-01-31', '2024-02-29', monthly))
  assert(occurs('2024-01-31', '2024-03-31', monthly))
  assert(!occurs('2024-01-31', '2024-03-29', monthly))
  assert(occurs('2024-02-29', '2025-02-28', { repeat: 'Yearly', interval: 1 }))
  assert(occurs('2024-12-26', '2025-01-09', { repeat: 'Weekly', interval: 2 }))
  assert.equal(range('2024-04-01', 'year').length, 366)
  assert.equal(local(occurrence(monthly, DT.fromISO('2024-02-29T11:00'))), '2024-03-31T10:00')
})
test('wall-clock recurrence across DST and early completion', () => {
  const now = DT.fromISO('2026-03-07T20:00', { zone: 'America/New_York' })
  const event = { date: '2026-03-01T08:00', repeat: 'Daily', interval: 1 }
  assert.equal(local(occurrence(event, now)), '2026-03-08T08:00')
  assert.equal(local(occurrence({ ...event, after: '2026-03-09T08:00' }, now)), '2026-03-09T08:00')
})
test('streaks count scheduled occurrences and missed days reset current only', () => {
  const task = {
    start: '2024-01-01',
    repeat: 'Weekly',
    interval: 1,
    log: { '2024-01-01': 'Completed', '2024-01-08': 'Completed' },
  }
  assert.deepEqual(streak(task, '2024-01-15'), { current: 2, longest: 2 })
  assert.deepEqual(streak(task, '2024-01-16'), { current: 0, longest: 2 })
})
test('legacy import, backup merge, invalid identifiers and unsafe links', () => {
  const d = fresh([])
  const legacy = { categories: [], trash: [], items: [{ id: 'a', repeat: 'Once', name: 'hello' }] }
  const updated = restore(legacy, d)
  assert.equal(merge(updated, updated).items.length, 1)
  assert.throws(() =>
    restore({ items: [{ ...legacy.items[0], id: "x'" }], trash: [], categories: [] }, d),
  )
  assert.throws(() =>
    schema.parse({ ...updated, items: [{ ...updated.items[0], cover: 'javascript:alert(1)' }] }),
  )
  assert.equal(youtube('https://youtube.com.evil.test/watch?v=12345678901'), '')
  assert.equal(youtube('https://youtu.be/12345678901'), '12345678901')
})
test('round amounts to minor units and quote CSV formulas', () => {
  assert.deepEqual(
    totals([
      { amount: 0.1, type: 'Expense' },
      { amount: 0.2, type: 'Expense' },
    ]),
    { expense: 0.3, income: 0 },
  )
  assert(csv([['=1+2']]).includes("'=1+2"))
})
