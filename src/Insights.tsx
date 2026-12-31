import { useState } from 'react'
import { DateTime as DT } from 'luxon'
import { Download, Printer } from 'lucide-react'
import {
  Choice,
  distinct,
  SearchBox,
  matches,
  PeriodTitle,
  Add,
  Empty,
  Controls,
  usePeriod,
  useHub,
  Balance,
  Progress,
} from './ui'
import { range, totals, streak, due, fmt, money } from './time'
import { csv, download, financeReport, printReport } from './reports'
type Bar = { label: string; values: number[] }
function Chart({
  bars,
  labels,
  currency = false,
}: {
  bars: Bar[]
  labels: string[]
  currency?: boolean
}) {
  const {
    data: { prefs: p },
  } = useHub()
  const [selected, pick] = useState(-1)
  const max = Math.max(1, ...bars.flatMap((x) => x.values))
  const label = (b: Bar) =>
    b.label + ' · ' + b.values.map((v, i) => labels[i] + ' ' + (currency ? money(v, p) : v)).join(' · ')
  return (
    <div>
      <div className="tools legend">
        {labels.map((s, i) => (
          <small key={s}>
            <i className={'series s' + i} />
            {s}
          </small>
        ))}
      </div>
      <div className="chart">
        {bars.map((b, i) => (
          <button
            key={b.label}
            aria-label={label(b)}
            title={label(b)}
            onMouseEnter={() => pick(i)}
            onFocus={() => pick(i)}
            onClick={() => pick(i)}
          >
            <div>
              {b.values.map((v, j) => (
                <i
                  key={j}
                  style={{ height: Math.max(1, (v / max) * 100) + '%' }}
                  className={'series s' + j}
                />
              ))}
            </div>
            <small>{bars.length < 15 || i % 4 === 0 ? b.label : ''}</small>
          </button>
        ))}
      </div>
      <small aria-live="polite">
        {bars[selected] ? label(bars[selected]) : 'Select a bar for details'}
      </small>
    </div>
  )
}
export function Insights({ finance = false }: { finance?: boolean }) {
  const { data, open, today } = useHub(),
    p = data.prefs
  const v = usePeriod(finance ? 'month' : 'week')
  const days = range(v.day, v.period)
  const [q, setQ] = useState(''),
    [type, setType] = useState(''),
    [cat, setCat] = useState('')
  const [history, showAll] = useState(false)
  const inside = (s?: string) =>
    !!s && (history || (s.slice(0, 10) >= days[0] && s.slice(0, 10) <= days.at(-1)!))
  const rows = data.transactions
    .filter(
      (r) =>
        inside(r.date) && (!type || type === r.type) && (!cat || cat === r.category) && matches(r, q),
    )
    .sort((a, b) => b.date.localeCompare(a.date))
  const categories = distinct(rows.filter((x) => x.type === 'Expense').map((x) => x.category || 'Other'))
    .map((label) => ({
      label,
      value: totals(rows.filter((x) => (x.category || 'Other') === label)).expense,
    }))
    .sort((a, b) => b.value - a.value)
  const groups = history
    ? Array.from(new Set(rows.map((x) => x.date.slice(0, 4)))).sort()
    : Array.from(new Set(days.map((d) => (v.period === 'year' ? d.slice(0, 7) : d))))
  const points = groups.map((g) => {
    const label = history
      ? g
      : DT.fromISO(g).toFormat(v.period === 'year' ? 'MMM' : v.period === 'week' ? 'ccc' : 'dd')
    const { income, expense } = totals(rows.filter((r) => r.date.startsWith(g)))
    const tasks = days
      .filter((d) => d.startsWith(g) && d <= today)
      .flatMap((d) => data.tasks.filter((t) => due(t, d)).map((t) => t.log[d] === 'Completed'))
    return { label, income, expense, done: tasks.filter(Boolean).length, total: tasks.length }
  })
  const txReport = financeReport(rows, p.currency)
  const count = (k: 'links' | 'knowledge') => data[k].filter((x) => inside(x.completed)).length
  return (
    <>
      <div className="between">
        <div className="tools">
          {!history && <Controls value={v} />}
          {finance && (
            <button aria-pressed={history} onClick={() => showAll(!history)}>
              {history ? 'By period' : 'All history'}
            </button>
          )}
        </div>
        {finance && <Add group="transactions" day={history ? today : v.day} />}
      </div>
      {finance && (
        <div className="tools">
          <SearchBox value={q} set={setQ} />
          <Choice
            label="Type"
            items={['Income', 'Expense']}
            value={type}
            set={setType}
            all="All types"
          />
          <Choice
            label="Category"
            items={distinct(data.transactions.map((x) => x.category))}
            value={cat}
            set={setCat}
            all="All categories"
          />
          <button onClick={() => download(csv(txReport), 'text/csv', 'finance.csv')}>
            <Download />
            CSV
          </button>
          <button onClick={() => printReport(txReport)}>
            <Printer />
            PDF
          </button>
        </div>
      )}
      {history ? <h3>All transactions</h3> : <PeriodTitle days={days} />}
      <div className="split">
        {!finance && (
          <>
            <section className="panel">
              <h3>Productivity</h3>
              <Progress
                total={points.reduce((s, x) => s + x.total, 0)}
                done={points.reduce((s, x) => s + x.done, 0)}
              />
              <Chart
                labels={['Completed', 'Scheduled']}
                bars={points.map((x) => ({ label: x.label, values: [x.done, x.total] }))}
              />
            </section>
            <section className="panel">
              <h3>Learning & habits</h3>
              <div className="balance">
                <div>
                  <small>Entries completed</small>
                  <strong>{count('knowledge')}</strong>
                </div>
                <div>
                  <small>Watched or read</small>
                  <strong>{count('links')}</strong>
                </div>
              </div>
              <h4>Consistency · best streak overall</h4>
              {data.tasks.map((t) => {
                const scheduled = days.filter((d) => d <= today && due(t, d)),
                  done = scheduled.filter((d) => t.log[d] === 'Completed').length
                return (
                  <div className="item" key={t.id}>
                    <b className="grow">{t.title}</b>
                    <small>
                      {scheduled.length ? Math.round((done / scheduled.length) * 100) + '%' : '—'} · Best{' '}
                      {streak(t, today).longest}
                    </small>
                  </div>
                )
              })}
              {!data.tasks.length && <Empty>Start a task to see consistency.</Empty>}
            </section>
          </>
        )}
        <section className="panel">
          <h3>Cash flow</h3>
          <Balance rows={rows} />
          <Chart
            currency
            labels={['Income', 'Expenses']}
            bars={points.map((x) => ({ label: x.label, values: [x.income, x.expense] }))}
          />
        </section>
        <section className="panel">
          <h3>Spending by category</h3>
          {categories.map((c) => (
            <button
              className="meter"
              key={c.label}
              onClick={() => {
                if (finance && c.label !== 'Other') setCat(cat === c.label ? '' : c.label)
                else alert(c.label + ' · ' + money(c.value, p))
              }}
            >
              <span className="between">
                {c.label}
                <b>{money(c.value, p)}</b>
              </span>
              <progress value={c.value} max={totals(rows).expense} />
            </button>
          ))}
          {!categories.length && <Empty>No expenses in this period.</Empty>}
        </section>
      </div>
      {finance && (
        <section className="panel">
          <h3>Transactions · {rows.length}</h3>
          {rows.map((x) => (
            <button className="item wide" key={x.id} onClick={() => open('transactions', x.id)}>
              <div className="grow text">
                <b>{x.title}</b>
                <small>
                  {[fmt(x.date, p), x.category, x.sub, x.method].filter(Boolean).join(' · ')}
                </small>
              </div>
              <b className={x.type === 'Expense' ? 'red' : 'green'}>
                {x.type === 'Expense' ? '−' : '+'}
                {money(x.amount, p)}
              </b>
            </button>
          ))}
          {!rows.length && <Empty>No matching transactions.</Empty>}
        </section>
      )}
    </>
  )
}
