import { DateTime as DT } from 'luxon'
import { Plus } from 'lucide-react'
import { Controls, Empty, PeriodTitle, usePeriod, useHub } from './ui'
import { iso, due, occurs, range, fmt, local, outcome } from './time'
import type { Task, EventItem } from './model'
function entries(d: string, tasks: Task[], items: EventItem[]) {
  return [
    ...tasks
      .filter((t) => due(t, d))
      .map((t) => ({ label: t.title, time: t.time, task: t, event: null })),
    ...items
      .filter((e) => occurs(e.date.slice(0, 10), d, e))
      .map((e) => ({ label: e.name, time: e.date.slice(11, 16), event: e, task: null })),
  ].sort((a, b) => a.time.localeCompare(b.time))
}
export function Calendar() {
  const { data, today, now, inspect } = useHub()
  const v = usePeriod()
  const days = range(v.day, v.period)
  const rows = (d: string) => entries(d, data.tasks, data.items)
  function select(d: string) {
    v.setDay(d)
    v.setPeriod('day')
  }
  const start = DT.fromISO(days[0])
  return (
    <>
      <Controls value={v} />
      <PeriodTitle days={days} />
      {v.period === 'year' ? (
        <div className="collection">
          {Array.from({ length: 12 }, (_, i) => {
            const m = start.plus({ months: i })
            return (
              <button
                className="panel month"
                key={i}
                onClick={() => {
                  v.setDay(iso(m))
                  v.setPeriod('month')
                }}
              >
                <h3>{m.toFormat('MMMM')}</h3>
                <div className="mini">
                  {range(iso(m), 'month').map((d, n) => (
                    <span
                      key={d}
                      style={{ gridColumnStart: n ? undefined : m.weekday }}
                      className={rows(d).length ? 'marked' : ''}
                    >
                      {n + 1}
                    </span>
                  ))}
                </div>
              </button>
            )
          })}
        </div>
      ) : v.period === 'month' ? (
        <section className="panel cal">
          <div className="month-grid">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((x) => (
              <small key={x}>{x}</small>
            ))}
            {days.map((d, i) => {
              const list = rows(d)
              return (
                <button
                  key={d}
                  style={{ gridColumnStart: i ? undefined : start.weekday }}
                  className={today === d ? 'today' : ''}
                  onClick={() => select(d)}
                >
                  <b>{i + 1}</b>
                  {list.slice(0, 3).map((x, n) => (
                    <span key={n} className={x.task ? '' : 'purple'}>
                      {x.label}
                    </span>
                  ))}
                  {!!list.length && <small>{list.length}</small>}
                  {list.length > 3 && <em>+{list.length - 3}</em>}
                </button>
              )
            })}
          </div>
        </section>
      ) : (
        days.map((d) => (
          <section className="panel" key={d}>
            <button className="text" onClick={() => select(d)}>
              <h3>
                {DT.fromISO(d).toFormat('cccc')} · {fmt(d, data.prefs)}
              </h3>
            </button>
            {rows(d).map(({ event: e, task: t }) =>
              t ? (
                <button
                  className="item wide"
                  key={t.id}
                  onClick={() => inspect({ group: 'tasks', id: t.id, day: d })}
                >
                  {t.title}
                  <small>
                    {[t.time, outcome(t, d, today), t.reminder && 'Reminder ' + t.reminder]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                </button>
              ) : (
                <button
                  key={e.id}
                  className="item wide"
                  onClick={() => inspect({ group: 'items', id: e.id, day: d })}
                >
                  {e.name}
                  <small>
                    {e.date.slice(11)} ·{' '}
                    {e.done ? 'Completed' : d + 'T' + e.date.slice(11) < local(now) ? 'Past' : e.repeat}
                    {e.notify && ' · Alert ' + e.notify + ' min before'}
                  </small>
                </button>
              ),
            )}
            {!rows(d).length && <Empty>Nothing scheduled.</Empty>}
            {data.notes[d] && <p>{data.notes[d]}</p>}
          </section>
        ))
      )}
    </>
  )
}
export function Events({ tab, setTab }: { tab: string; setTab: (v: string) => void }) {
  const { data, now } = useHub()
  const past =
    tab !== 'History'
      ? []
      : data.items
          .flatMap((e) => {
            const rows = e.history.map((d) => ({ d, e, state: 'Completed' }))
            if (e.done && !rows.length) rows.push({ d: e.date, e, state: 'Completed' })
            if (!e.done && e.date && e.date < local(now)) {
              if (e.repeat === 'Once') rows.push({ d: e.date, e, state: 'Expired' })
              else {
                let d = DT.fromISO(e.date, { zone: data.prefs.zone })
                const start = d
                let n = 0
                while (d < now && d.isValid && n < 50000) {
                  if (!e.after || local(d) >= e.after)
                    rows.push({ d: local(d), e, state: 'Past occurrence' })
                  n++
                  d = start.plus({
                    [e.repeat === 'Daily'
                      ? 'days'
                      : e.repeat === 'Weekly'
                        ? 'weeks'
                        : e.repeat === 'Monthly'
                          ? 'months'
                          : 'years']: n * e.interval,
                  })
                }
              }
            }
            return rows
          })
          .sort((a, b) => b.d.localeCompare(a.d))
  return (
    <>
      <div className="between">
        <div className="tools">
          {['Reminders', 'Categories', 'History', 'Recycle bin'].map((x) => (
            <button key={x} aria-pressed={tab === x} onClick={() => setTab(x)}>
              {x}
            </button>
          ))}
        </div>
        <button
          className="primary"
          onClick={() => (tab === 'Categories' ? window.eventsUI.category() : window.eventsUI.edit())}
        >
          <Plus />
          {tab === 'Categories' ? 'Category' : 'Reminder'}
        </button>
      </div>
      {tab === 'History' ? (
        <section className="panel">
          {past.map(({ e, d, state }, i) => (
            <button className="item wide" key={i} onClick={() => window.eventsUI.edit(e.id)}>
              {e.name}
              <small>
                {d && fmt(d, data.prefs)} · {state}
              </small>
            </button>
          ))}
          {!past.length && <Empty>No past events yet.</Empty>}
        </section>
      ) : (
        <div id="content" />
      )}
    </>
  )
}
