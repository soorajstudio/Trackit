import { useState } from 'react'
import {
  Add,
  Controls,
  TaskRow,
  useHub,
  Empty,
  Progress,
  SearchBox,
  matches,
  Choice,
  distinct,
  usePeriod,
} from './ui'
import { due, outcome, streak, fmt } from './time'
export function Daily() {
  const { data, change, today, open, notice } = useHub()
  const v = usePeriod('day'),
    d = v.day
  const [mode, setMode] = useState('Schedule'),
    [q, set] = useState(''),
    [cat, filter] = useState('')
  const all = data.tasks.filter((t) => matches(t, q) && (!cat || t.category === cat))
  const tasks = all.filter((t) => due(t, d))
  const list = all.filter((t) => (mode === 'Archived' ? t.archived : !t.archived))
  const completed = tasks.filter((t) => outcome(t, d, today) === 'Completed').length
  return (
    <>
      <div className="between">
        <Controls fixed value={v} />
        <Add group="tasks" day={d} />
      </div>
      <div className="tools">
        {['Schedule', 'All tasks', 'Archived'].map((x) => (
          <button key={x} aria-pressed={mode === x} onClick={() => setMode(x)}>
            {x}
          </button>
        ))}
        <SearchBox value={q} set={set} />
        <Choice
          value={cat}
          set={filter}
          label="Category"
          items={distinct(data.tasks.map((x) => x.category))}
          all="All categories"
        />
      </div>
      <div className="split">
        <section className="panel">
          {mode === 'Schedule' ? (
            <>
              <Progress total={tasks.length} done={completed} />
              {tasks.map((t) => (
                <TaskRow key={t.id} t={t} d={d} />
              ))}
              {!tasks.length && <Empty>No matching tasks on this day.</Empty>}
            </>
          ) : (
            <>
              {list.map((t) => (
                <div className="item" key={t.id}>
                  <button className="grow text" onClick={() => open('tasks', t.id)}>
                    <b>{t.title}</b>
                    <small>{[t.repeat, t.category].filter(Boolean).join(' · ')}</small>
                  </button>
                  <small>Best streak · {streak(t, today).longest}</small>
                </div>
              ))}
              {!list.length && <Empty>Nothing here yet.</Empty>}
            </>
          )}
        </section>
        <section className="panel">
          <form
            key={d}
            onSubmit={(e) => {
              e.preventDefault()
              const text = String(new FormData(e.currentTarget).get('note'))
              change((a) => {
                a.notes[d] = text
              })
              notice('Daily note saved')
            }}
          >
            <label>
              Daily note · {fmt(d, data.prefs)}
              <textarea
                name="note"
                rows={5}
                placeholder="What stood out today?"
                defaultValue={data.notes[d]}
              />
            </label>
            <button>Save note</button>
          </form>
          <h3 className="gap">Task history</h3>
          {all
            .flatMap((t) => Object.entries(t.log).map(([day, state]) => ({ day, state, t })))
            .sort((a, b) => b.day.localeCompare(a.day))
            .map(({ day, state, t }) => (
              <button
                key={day + t.id}
                className="item wide"
                onClick={() => {
                  v.setDay(day)
                  setMode('Schedule')
                }}
              >
                {t.title}
                <small>
                  {fmt(day, data.prefs)} · {state}
                </small>
              </button>
            ))}
          {!all.some((t) => Object.keys(t.log).length > 0) && (
            <Empty>Completed and skipped tasks appear here.</Empty>
          )}
        </section>
      </div>
    </>
  )
}
