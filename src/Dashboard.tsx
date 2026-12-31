import { useState, useEffect } from 'react'
import {
  CalendarDays,
  Clock3,
  SlidersHorizontal,
  ChevronRight,
  ListChecks,
  Timer,
  Wallet,
  Flame,
  BookOpen,
  Bookmark,
  Check,
  ArrowDownLeft,
  ArrowUpRight,
  Star,
  CircleCheck,
  Library,
  Clock4,
} from 'lucide-react'
import { DateTime as DT } from 'luxon'
import { due, occurrence, outcome, range, streak, money, totals } from './time'
import { Modal, useHub } from './ui'
import { Customize } from './Settings'
import { widgets as order, type Widget } from './model'
import { EntryList } from './Reader'
const icons = [ListChecks, Timer, Wallet, Flame, BookOpen, Bookmark]
function Countdown({ target }: { target?: number }) {
  const [now, tick] = useState(Date.now())
  useEffect(() => {
    if (!target) return
    const h = setInterval(() => tick(Date.now()), 1000)
    return () => clearInterval(h)
  }, [target])
  const sec = Math.max(0, Math.ceil(((target || 0) - now) / 1000))
  const parts = [sec / 86400, (sec / 3600) % 24, (sec / 60) % 60, sec % 60]
  return (
    <div className="countdown-face" role="timer" aria-label="Next event countdown">
      {['Days', 'Hours', 'Mins', 'Secs'].map((label, i) => (
        <div key={label}>
          <strong>{target ? String(Math.floor(parts[i])).padStart(2, '0') : '–'}</strong>
          <small>{label}</small>
        </div>
      ))}
    </div>
  )
}

function LibraryArt({ books = false }: { books?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 66" className="library-art" fill="none">
      {books ? (
        <g strokeLinejoin="round">
          <path fill="#C6E5FA" d="M9 52 48 42 92 54 54 65z" />
          {[0, 1, 2].map((i) => (
            <g key={i} transform={'translate(' + (i === 1 ? 11 : 4) + ' ' + i * 14 + ')'}>
              <path
                fill={['#68BCEA', '#227FB8', '#369CBF'][i]}
                d="M14 14 45 4 78 13v13L46 36 14 27Q7 25 9 18Q10 15 14 14Z"
              />
              <path fill="#E1F6FF" d="M46 25 77 16v8l-31 9q-4-4 0-8" />
              <path fill={['#ACDFFC', '#7AD0F3', '#5ABCD9'][i]} d="M11 16 45 5 78 13 45 24z" />
              <path stroke="#fff" strokeWidth="1.6" d="m16 18-1 7m4-6-1 7" />
            </g>
          ))}
          <path fill="#2375BC" d="m44 15 8 2 13-4-8-2z" />
          <path fill="#FBB556" d="m58 24 7-2v11l-4-2-3 4z" />
        </g>
      ) : (
        <g>
          <rect
            x="10"
            y="14"
            width="42"
            height="48"
            rx="7"
            fill="#FCE1ED"
            transform="rotate(-14 31 38)"
          />
          <rect x="26" y="7" width="43" height="53" rx="7" fill="#F7B7D1" />
          <g transform="rotate(12 61 34)">
            <rect x="40" y="10" width="43" height="54" rx="7" fill="#DC789F" />
            <rect x="40" y="7" width="43" height="54" rx="7" fill="#F798BC" />
            <path fill="#FFF4FA" d="M53 20q0-2 2-2h13q2 0 2 2v24l-8.5-6-8.5 6z" />
          </g>
        </g>
      )}
    </svg>
  )
}
export function Dashboard() {
  const { data, now, today } = useHub(),
    p = data.prefs
  const [editing, edit] = useState(false)
  const [list, showList] = useState<Widget>()
  const tasks = data.tasks.filter((t) => due(t, today))
  const pending = tasks.filter((t) => outcome(t, today, today) === 'Pending')
  const done = tasks.filter((t) => t.log[today] === 'Completed')
  const events = data.items
    .filter((x) => !x.done && x.date)
    .map((x) => ({ x, date: occurrence(x, now) }))
    .filter((x) => x.date > now)
    .sort((a, b) => +a.date - +b.date)
  const tx = data.transactions.filter((t) => t.date.startsWith(today))
  const habits = data.tasks
    .filter((t) => !t.archived && t.repeat !== 'Once')
    .map((t) => ({ t, ...streak(t, today) }))

  const week = range(today, 'week')
  const next = events[0]

  const { income, expense } = totals(tx)
  const percent = tasks.length ? Math.round((done.length / tasks.length) * 100) : 0
  const skipped = tasks.length - pending.length - done.length
  const soon = events.filter((e) => e.date < now.plus({ days: 7 })).length
  const widgets = [
    <div className="task-overview">
      <div
        className="ring"
        style={{ background: 'conic-gradient(var(--blue) ' + percent + '%,var(--line) 0)' }}
      >
        <b>{percent}%</b>
      </div>
      <div className="outcomes">
        {['Completed', 'Pending', 'Skipped'].map((label, i) => (
          <div key={label}>
            <i />
            {label}
            <b>{[done.length, pending.length, skipped][i]}</b>
          </div>
        ))}
      </div>
    </div>,
    <>
      <div className="metric">
        <strong>{events.length}</strong> upcoming <small>{soon} in the next 7 days</small>
      </div>
      {next ? (
        <Countdown target={+next.date} />
      ) : (
        <div className="no-events">
          <Clock4 />
          No upcoming events
        </div>
      )}
    </>,
    <>
      <div className="metric">
        <strong>{money(income - expense, p)}</strong> balance
      </div>
      <div className="widget-stats">
        <div>
          <small>
            <ArrowDownLeft className="green" />
            Income
          </small>
          <b>{money(income, p)}</b>
        </div>
        <div>
          <small>
            <ArrowUpRight className="red" />
            Expenses
          </small>
          <b>{money(expense, p)}</b>
        </div>
      </div>
    </>,
    <>
      <div className="metric">
        <strong>{habits.filter((x) => x.current > 0).length}</strong> active{' '}
        <small>Best streak {habits.reduce((best, x) => Math.max(best, x.longest), 0)}</small>
      </div>
      <div className="week">
        {week.map((d) => {
          const active = data.tasks.some((t) => t.log[d] === 'Completed')
          return (
            <div key={d} className={today === d ? 'current' : ''}>
              <small>{DT.fromISO(d).toFormat('ccc')}</small>
              <b className={active ? 'achieved' : ''}>{active ? <Check /> : Number(d.slice(-2))}</b>
            </div>
          )
        })}
      </div>
    </>,
    <>
      <div className="metric">
        <strong>{data.knowledge.length}</strong>
        {data.knowledge.length === 1 ? 'entry' : 'entries'}
        <LibraryArt books />
      </div>
      <div className="widget-stats">
        <div>
          <small>
            <Library />
            Exploring
          </small>
          <b>{data.knowledge.filter((x) => x.status === 'Exploring').length}</b>
        </div>
        <div>
          <small>
            <CircleCheck />
            Completed
          </small>
          <b>{data.knowledge.filter((x) => x.status === 'Completed').length}</b>
        </div>
      </div>
    </>,
    <>
      <div className="metric">
        <strong>{data.links.length}</strong>saved
        <LibraryArt />
      </div>
      <div className="widget-stats">
        <div>
          <small>
            <Clock4 />
            Unread
          </small>
          <b>{data.links.filter((x) => x.status === 'Unread').length}</b>
        </div>
        <div>
          <small>
            <Star />
            Favourites
          </small>
          <b>{data.links.filter((x) => x.favourite).length}</b>
        </div>
      </div>
    </>,
  ]
  return (
    <>
      <section className="hero">
        <div className="when">
          <CalendarDays />
          {now.toFormat(p.format === 'dd MMM yyyy' ? 'cccc, d MMMM yyyy' : 'cccc, ' + p.format)}
          <span />
          <Clock3 />
          {now.toFormat('h:mm a')}
        </div>
        <h1>
          Good {now.hour < 12 ? 'morning' : now.hour < 17 ? 'afternoon' : 'evening'},{' '}
          {p.name.split(' ')[0]}
          <span>.</span>
        </h1>
        <p>
          Make time for <em>what matters.</em>
        </p>
      </section>
      <div className="between overview">
        <h2>Today’s overview</h2>
        <button className="plain" onClick={() => edit(true)}>
          <SlidersHorizontal />
          Customize
        </button>
      </div>
      <div className="widgets">
        {p.order
          .filter((w) => !p.hidden.includes(w))
          .map((w) => {
            const i = order.indexOf(w),
              Icon = icons[i]
            return (
              <section key={w} className={'panel widget w' + i}>
                <div className="between">
                  <h3>
                    <span className="stamp">
                      <Icon />
                    </span>
                    {w}
                  </h3>
                  <button
                    className="plain view-all"
                    aria-label={'View all ' + w}
                    onClick={() => showList(w)}
                  >
                    View all <ChevronRight />
                  </button>
                </div>
                <div className="widget-body">{widgets[i]}</div>
              </section>
            )
          })}
      </div>
      {list && <EntryList widget={list} close={() => showList(undefined)} />}
      {editing && (
        <Modal title="Customize dashboard" close={() => edit(false)}>
          <Customize />
        </Modal>
      )}
    </>
  )
}
