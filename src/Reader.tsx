import { ChevronRight, ExternalLink, Download } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { type Group, type RecordItem, type EventItem, type Task, type Widget } from './model'
import { due, fmt, local, money, occurrence, outcome, streak } from './time'
import { Modal, SearchBox, useHub, Empty, matches } from './ui'

export type Selection = { group: Group | 'items'; id: string; day?: string }
type Row = RecordItem | EventItem

function repeatText(x: Task | EventItem) {
  if (x.interval === 1 || x.repeat === 'Once') return x.repeat
  const unit = { Daily: 'days', Weekly: 'weeks', Monthly: 'months', Yearly: 'years' }[x.repeat]
  return 'Every ' + x.interval + ' ' + unit
}

function describe(x: Row, hub: ReturnType<typeof useHub>, day?: string) {
  const {
    now,
    today,
    data: { prefs: p },
  } = hub
  if ('start' in x) {
    const d = day || today
    const state =
      x.archived && !day
        ? 'Archived'
        : due(x, d)
          ? outcome(x, d, today)
          : x.start > d
            ? 'Upcoming'
            : 'Not scheduled'
    return [state, repeatText(x), x.time].filter(Boolean).join(' · ')
  }
  if ('name' in x) {
    if (x.done) return 'Completed'
    if (!x.date) return 'No due date'
    const date = day ? day + x.date.slice(10) : local(occurrence(x, now))
    return fmt(date, p) + (date < local(now) ? ' · Past' : '')
  }
  if ('amount' in x) return [x.type, money(x.amount, p), fmt(x.date, p)].join(' · ')
  return ['repository' in x ? x.repository : x.platform, x.status, fmt(x.created.slice(0, 10), p)].join(
    ' · ',
  )
}

const collections: Record<Widget, [Selection['group'], string]> = {
  'Daily progress': ['tasks', 'All tasks'],
  'Activity streaks': ['tasks', 'Recurring tasks'],
  'Upcoming events': ['items', 'All events'],
  Finances: ['transactions', 'All transactions'],
  Knowledge: ['knowledge', 'Knowledge entries'],
  'Saved content': ['links', 'Saved content'],
}
export function EntryList({ widget, close }: { widget: Widget; close: () => void }) {
  const hub = useHub(),
    { data, now, today, inspect } = hub
  const [q, search] = useState('')
  const [group, title] = collections[widget]
  const recurring = widget === 'Activity streaks'
  let rows: Row[]
  if (group === 'items') {
    const ranked = data.items.map((x) => ({ x, date: x.date ? +occurrence(x, now) : Infinity }))
    const rank = ({ x, date }: (typeof ranked)[number]) =>
      x.done ? 3 : !x.date ? 2 : date < +now ? 1 : 0
    rows = ranked
      .sort((a, b) => rank(a) - rank(b) || (rank(a) === 1 ? b.date - a.date : a.date - b.date))
      .map((v) => v.x)
  } else if (group === 'tasks') {
    rows = data.tasks
      .filter((t) => !recurring || t.repeat !== 'Once')
      .sort(
        (a, b) =>
          Number(!!a.archived) - Number(!!b.archived) || Number(due(b, today)) - Number(due(a, today)),
      )
  } else if (group === 'transactions')
    rows = [...data.transactions].sort((a, b) => b.date.localeCompare(a.date))
  else rows = [...data[group]].sort((a, b) => b.created.localeCompare(a.created))

  const results = rows.filter(
    (x) =>
      !q ||
      ('name' in x
        ? [x.name, x.notes].join(' ').toLowerCase().includes(q.toLowerCase())
        : matches(x, q)),
  )
  return (
    <Modal title={title} close={close}>
      <div className="reader-list">
        {rows.length > 0 && <SearchBox value={q} set={search} />}
        {results.map((x) => (
          <button className="item wide" key={x.id} onClick={() => inspect({ group, id: x.id })}>
            <span className="grow text">
              <b>{'name' in x ? x.name : x.title}</b>
              <small>
                {recurring && 'start' in x ? streak(x, today).current + ' in a row · ' : ''}
                {describe(x, hub)}
              </small>
            </span>
            <ChevronRight />
          </button>
        ))}
        {!results.length && <Empty>{rows.length ? 'No matching entries.' : 'No entries yet.'}</Empty>}
      </div>
    </Modal>
  )
}

export function Reader({ selection, close }: { selection: Selection; close: () => void }) {
  const hub = useHub(),
    { data, now, today } = hub,
    p = data.prefs
  const { group, id, day } = selection
  const row = data[group].find((x) => x.id === id)
  if (!row)
    return (
      <Modal title="Entry unavailable" close={close}>
        This entry is no longer available.
      </Modal>
    )
  const title = 'name' in row ? row.name : row.title
  const fields: [string, ReactNode][] = []
  const date = (d?: string) => (d ? fmt(d, p) : '')
  const add = (label: string, value: ReactNode) => {
    if (value || value === 0) fields.push([label, value])
  }
  let image = '',
    history: [string, string][] = []
  if ('name' in row) {
    const category = data.categories.find((x) => x.id === row.cat)
    add('Category', category?.name)
    add('Subcategory', category?.subs.find((x) => x.id === row.sub)?.name)
    add('Starts', date(row.date))
    if (row.date && row.repeat !== 'Once' && !row.done)
      add('Next occurrence', date(local(occurrence(row, now))))
    add('Repeat', repeatText(row))
    add('Priority', row.priority)
    add(
      'Reminder',
      row.notify === '0' ? 'At event time' : row.notify ? row.notify + ' minutes before' : 'Off',
    )
    for (const [key, v] of Object.entries(row.meta))
      add(key === 'forWho' ? 'Requested by' : key[0]?.toUpperCase() + key.slice(1), v)
    image = row.cover
    history = row.history.map((d) => [d, 'Completed'])
  } else {
    add('Category', row.category)
    add('Subcategory', row.sub)
    if ('start' in row) {
      const stats = streak(row, today)
      if (day) add('Selected date', date(day))
      add('Start date', date(row.start))
      add('Repeat', repeatText(row))
      add('Deadline', row.time)
      add('Reminder', row.reminder)
      add('Priority', row.priority)
      add('Archived', date(row.archived))
      if (row.repeat !== 'Once') {
        add('Current streak', stats.current)
        add('Longest streak', stats.longest)
      }
      history = Object.entries(row.log)
    } else if ('amount' in row) {
      add('Payment method', row.method)
      add('Currency', p.currency)
    } else {
      if (row.url)
        add(
          'Website',
          <a href={row.url} target="_blank" rel="noopener noreferrer">
            {row.url} <ExternalLink />
          </a>,
        )
      if ('repository' in row) {
        add('Folder', row.folder)
        if (row.rating) add('Rating', row.rating + ' / 5')
        for (const [key, v] of Object.entries(row.fields)) add(key, v)
      } else {
        image = row.thumbnail
        add('Favourite', row.favourite ? 'Yes' : 'No')
        history = row.views.map((d) => [d, 'Opened'])
      }
      add('Tags', row.tags)
      add('Added', date(row.created))
      add('Updated', date(row.updated))
      add('Completed', date(row.completed))
    }
  }
  return (
    <Modal title={title} close={close}>
      <article className="reader stack">
        <div className="reader-summary">{describe(row, hub, day)}</div>
        {image && p.previews && (
          <img src={image} referrerPolicy="no-referrer" className="photo" alt="" />
        )}
        {'description' in row && row.description && <p className="prose">{row.description}</p>}
        {fields.length > 0 && (
          <dl>
            {fields.map(([label, value], i) => (
              <div key={i}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {row.notes && (
          <section>
            <h3>Notes</h3>
            <p className="prose">{row.notes}</p>
          </section>
        )}
        {'files' in row &&
          row.files.map((f, i) => (
            <div key={i}>
              {f.data.startsWith('data:image/') && <img className="photo" src={f.data} alt={f.name} />}
              <a href={f.data} download={f.name}>
                <Download /> {f.name}
              </a>
            </div>
          ))}
        {history.length > 0 && (
          <details>
            <summary>History ({history.length})</summary>
            {history
              .sort(([a], [b]) => b.localeCompare(a))
              .map(([d, state], i) => (
                <div className="between item" key={i}>
                  {state}
                  <small>{date(d)}</small>
                </div>
              ))}
          </details>
        )}
      </article>
    </Modal>
  )
}
