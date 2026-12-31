import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { DateTime as DT } from 'luxon'
import {
  X,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Check,
  Minus,
  ArrowUpRight,
  ArrowDownLeft,
} from 'lucide-react'
import { fmt, iso, money, outcome, periods, totals, type Period } from './time'
import type { Data, Group, RecordItem, Task, Tx } from './model'
import type { Change, Account } from './storage'
import type { Selection } from './Reader'
export const names = { tasks: 'task', transactions: 'transaction', knowledge: 'entry', links: 'link' }
export const pages = [
  'Dashboard',
  'Daily Tracker',
  'Finance Tracker',
  'Countdowns & Events',
  'Knowledge Repository',
  'Saved Content',
  'Calendar',
  'Analytics',
  'Settings',
]
export type Hub = {
  data: Data
  change: Change
  today: string
  now: DT
  go: (page: number) => void
  open: (g: Group, id?: string, day?: string) => void
  inspect: (entry: Selection) => void
  account: Account
  notice: (text: string) => void
  accountOpen: () => void
  dirty: () => boolean
}
export const Context = createContext<Hub>(null!)
export const useHub = () => useContext(Context)
export function Modal({
  children,
  title,
  close,
}: {
  children: ReactNode
  title: string
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      className="sheet"
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <section>
        <div className="sheet-heading">
          <h2>{title}</h2>
          <button className="plain" onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  )
}
export function Add({ group, day }: { group: Group; day?: string }) {
  const { open } = useHub()
  return (
    <button className="primary" onClick={() => open(group, undefined, day)}>
      <Plus />
      Add {names[group]}
    </button>
  )
}
export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="blank">
      {children}
      {action}
    </div>
  )
}
export function SearchBox({ value, set }: { value: string; set: (s: string) => void }) {
  return (
    <div className="find">
      <Search />
      <input
        type="search"
        placeholder="Search…"
        aria-label="Search records"
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </div>
  )
}
export function Choice({
  label,
  value,
  set,
  items,
  all,
}: {
  label: string
  value: string
  set: (s: string) => void
  items: readonly string[]
  all?: string
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
      {all && <option value="">{all}</option>}
      {items.map((x) => (
        <option key={x}>{x}</option>
      ))}
    </select>
  )
}
export const distinct = (items: string[]) => Array.from(new Set(items.filter(Boolean))).sort()
export function matches(x: RecordItem, q: string) {
  const { files, ...rest } = x as RecordItem & { files?: unknown }
  return q
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((w) => JSON.stringify(Object.values(rest)).toLowerCase().includes(w))
}
export function usePeriod(initial: Period = 'month') {
  const { today } = useHub()
  const [day, setDay] = useState(today),
    [period, setPeriod] = useState(initial)
  return { day, setDay, period, setPeriod }
}
export function Controls({
  value,
  fixed = false,
}: {
  value: ReturnType<typeof usePeriod>
  fixed?: boolean
}) {
  const { today } = useHub()
  const { day, setDay, period, setPeriod } = value
  const step = (n: number) => setDay(iso(DT.fromISO(day).plus({ [period]: n })))
  return (
    <div className="tools">
      {!fixed && (
        <Choice label="Period" value={period} set={(s) => setPeriod(s as Period)} items={periods} />
      )}
      <div className="joined">
        <button aria-label="Previous" onClick={() => step(-1)}>
          <ChevronLeft />
        </button>
        <input
          type="date"
          aria-label="Selected date"
          value={day}
          onChange={(e) => e.target.value && setDay(e.target.value)}
        />
        <button aria-label="Next" onClick={() => step(1)}>
          <ChevronRight />
        </button>
      </div>
      <button onClick={() => setDay(today)}>Today</button>
    </div>
  )
}
export function TaskRow({ t, d }: { t: Task; d: string }) {
  const { today, open, change } = useHub()
  const status = outcome(t, d, today),
    done = status === 'Completed'
  function mark(state: 'Completed' | 'Skipped' | 'Pending') {
    change((a) => {
      const log = a.tasks.find((x) => x.id === t.id)!.log
      if (status === state) delete log[d]
      else log[d] = state
    })
  }
  return (
    <div className="item">
      <button
        aria-label={(done ? 'Reopen ' : 'Complete ') + t.title}
        className={'box ' + (done ? 'checked' : '')}
        onClick={() => mark('Completed')}
      >
        {done && <Check />}
      </button>
      <button className="grow text" onClick={() => open('tasks', t.id, d)}>
        <b className={done ? 'strike' : ''}>{t.title}</b>
        <small>{[t.time, t.category, t.repeat].filter(Boolean).join(' · ')}</small>
      </button>
      {status !== 'Pending' ? (
        <small>{status}</small>
      ) : (
        <span className={'chip ' + t.priority}>{t.priority}</span>
      )}
      {!done && (
        <button
          className="plain"
          title={status === 'Skipped' ? 'Undo skip' : 'Skip'}
          aria-label={status === 'Skipped' ? 'Undo skip' : 'Skip'}
          onClick={() => mark('Skipped')}
        >
          <Minus />
        </button>
      )}
    </div>
  )
}
export function Progress({ done, total }: { done: number; total: number }) {
  const percent = total ? Math.round((done / total) * 100) : 0
  return (
    <div className="progress">
      <div
        className="ring"
        style={{ background: 'conic-gradient(var(--blue) ' + percent + '%, var(--line) 0)' }}
      >
        <b>{percent}%</b>
      </div>
      <div>
        <strong>
          {done} of {total} completed
        </strong>
        <small>{total ? total - done + ' remaining' : 'No tasks scheduled'}</small>
      </div>
    </div>
  )
}
export function Balance({ rows }: { rows: Tx[] }) {
  const {
    data: { prefs },
  } = useHub()
  const { income, expense } = totals(rows)
  return (
    <div className="balance">
      {[income, expense, income - expense].map((v, i) => (
        <div key={i}>
          <small>
            {i === 1 ? (
              <ArrowUpRight className="red" />
            ) : i === 0 ? (
              <ArrowDownLeft className="green" />
            ) : null}
            {['Income', 'Expenses', 'Balance'][i]}
          </small>
          <strong>{money(v, prefs)}</strong>
        </div>
      ))}
    </div>
  )
}
export function PeriodTitle({ days }: { days: string[] }) {
  const {
    data: { prefs },
  } = useHub()
  return (
    <h3>
      {fmt(days[0], prefs)}
      {days.length > 1 ? ' – ' + fmt(days.at(-1)!, prefs) : ''}
    </h3>
  )
}
