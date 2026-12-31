import { createRoot } from 'react-dom/client'
import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { DateTime as DT } from 'luxon'
import {
  LayoutDashboard,
  SquareCheckBig,
  Wallet,
  Timer,
  BookOpen,
  Bookmark,
  CalendarDays,
  ChartNoAxesCombined,
  Settings2,
  PanelLeft,
  Menu,
  Search,
  Bell,
  Cloud,
  ChevronRight,
  HardDrive,
  Sun,
  Moon,
} from 'lucide-react'
import { Context, Modal, pages, SearchBox, matches } from './ui'
import { type Group, type Events as EventData, type Data, groups } from './model'
import { eventClock, iso, local, occurrence, due } from './time'
import { cloud, useStore, useAccount, type Account } from './storage'
import { Reader, type Selection } from './Reader'
import { Dashboard } from './Dashboard'
import { Daily } from './Daily'
import { Library } from './Library'
import { Editor } from './Editor'
import { Calendar, Events } from './Calendar'
import { Insights } from './Insights'
import { Settings, AccountForm } from './Settings'
import { backup } from './reports'
import './hub.css'
const icons = [
  LayoutDashboard,
  SquareCheckBig,
  Wallet,
  Timer,
  BookOpen,
  Bookmark,
  CalendarDays,
  ChartNoAxesCombined,
  Settings2,
]
const paths = [
  'dashboard',
  'tasks',
  'finance',
  'events',
  'knowledge',
  'saved',
  'calendar',
  'analytics',
  'settings',
]
const route = () => Math.max(0, paths.indexOf(location.hash.slice(1)))
function Loading() {
  return (
    <div className="loading" aria-label="Loading workspace">
      <img width="54" src="/bell.svg" alt="Trackit" />
      <div />
      <div />
    </div>
  )
}
function App() {
  const account = useAccount()
  const [updated, setUpdated] = useState(false)
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
    const workers = navigator.serviceWorker
    let current = workers.controller
    function changed() {
      if (current && current !== workers.controller) setUpdated(true)
      current = workers.controller
    }
    workers.addEventListener('controllerchange', changed)
    const registration = workers.register('/sw.js', { updateViaCache: 'none' }).catch((e) => {
      console.warn('Offline mode unavailable', e)
    })
    function check() {
      if (document.visibilityState === 'visible' && navigator.onLine)
        registration.then((reg) => reg?.update()).catch(() => {})
    }
    document.addEventListener('visibilitychange', check)
    return () => {
      workers.removeEventListener('controllerchange', changed)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  return (
    <>
      {account === undefined ? <Loading /> : <Session account={account} key={account?.id || 'local'} />}
      {updated && (
        <div className="toast" role="status">
          Update ready. Save any changes first.{' '}
          <button onClick={() => location.reload()}>Refresh</button>
        </div>
      )}
    </>
  )
}
function Session({ account }: { account: Account }) {
  const store = useStore(account)
  const { data, error, conflict, sync } = store
  return (
    <>
      {error && (
        <div className="notice" role="alert">
          {error} {data && <button onClick={() => backup(data)}>Download edits</button>}
          {account && !data && (
            <button onClick={() => cloud?.auth.signOut({ scope: 'local' })}>
              Return to local workspace
            </button>
          )}
          <button onClick={() => (conflict.current ? location.reload() : sync())}>
            {conflict.current ? 'Reload' : 'Retry'}
          </button>
        </div>
      )}
      {data ? <Workspace data={data} store={store} account={account} /> : !error && <Loading />}
    </>
  )
}
function Workspace({
  data,
  store,
  account,
}: {
  data: Data
  store: ReturnType<typeof useStore>
  account: Account
}) {
  const { change, status, dirty } = store,
    p = data.prefs
  const [page, navigate] = useState(route),
    [tab, setTab] = useState('Reminders')
  const [collapsed, collapse] = useState(false),
    [menu, toggle] = useState(false)
  const [selected, inspect] = useState<Selection>()
  const [editor, edit] = useState<{ group: Group; id?: string; day?: string }>()
  const [modal, show] = useState(''),
    [msg, notice] = useState(''),
    [q, search] = useState('')
  const [stamp, tick] = useState(Date.now),
    [system, theme] = useState(matchMedia('(prefers-color-scheme: dark)').matches)
  const now = DT.fromMillis(stamp, { zone: p.zone }),
    today = iso(now)
  const dark = p.theme === 'Dark' || (p.theme === 'System' && system)
  const close = () => {
    inspect(undefined)
    show('')
    search('')
  }
  function open(group: Group, id?: string, day?: string) {
    close()
    edit({ group, id, day })
  }
  function go(i: number) {
    location.hash = paths[i]
    navigate(i)
    close()
    toggle(false)
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 5000)
    const mq = matchMedia('(prefers-color-scheme: dark)')
    function update() {
      theme(mq.matches)
    }
    function hash() {
      navigate(route())
      toggle(false)
      close()
      edit(undefined)
    }
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') toggle(false)
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'k' &&
        !document.querySelector('dialog[open]')
      ) {
        e.preventDefault()
        show('Search')
      }
    }
    mq.addEventListener('change', update)
    window.addEventListener('hashchange', hash)
    window.addEventListener('keydown', key)
    return () => {
      clearInterval(timer)
      mq.removeEventListener('change', update)
      window.removeEventListener('hashchange', hash)
      window.removeEventListener('keydown', key)
      for (const pop of document.querySelectorAll('#modal [popover]')) document.body.appendChild(pop)
      const el = document.querySelector<HTMLDialogElement>('#modal')!
      el.close()
      el.innerHTML = ''
    }
  }, [])
  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])
  useEffect(() => {
    if (msg) {
      const id = setTimeout(() => notice(''), 4000)
      return () => clearTimeout(id)
    }
  }, [msg])
  const commit = useCallback((e: EventData) => change((a) => Object.assign(a, e)), [change])
  const minute = local(now)
  useLayoutEffect(() => {
    const { categories, items, trash } = data
    window.eventsUI.initializeEvents({ categories, items, trash }, commit, eventClock(p), tab)
  }, [data, commit, page, tab])
  const reminders = [
    ...data.tasks
      .filter((t) => due(t, today) && !t.log[today] && t.reminder)
      .map((t) => ({
        id: t.id,
        label: t.title,
        at: today + 'T' + t.reminder,
        run: () => inspect({ group: 'tasks', id: t.id }),
      })),
    ...data.items
      .filter((e) => e.date && !e.done && e.notify)
      .map((e) => ({
        id: e.id,
        label: e.name,
        at: local(occurrence(e, now.startOf('minute')).minus({ minutes: Number(e.notify) })),
        run: () => inspect({ group: 'items', id: e.id }),
      }))
      .filter((r) => r.at.startsWith(today)),
  ].sort((a, b) => a.at.localeCompare(b.at))
  useEffect(() => {
    if (!p.alerts || !('Notification' in window) || Notification.permission !== 'granted') return
    for (const r of reminders)
      if (r.at === minute) {
        const key = 'trackit-alert-' + (account?.id || 'local') + r.id
        if (sessionStorage.getItem(key) === minute) continue
        sessionStorage.setItem(key, minute)
        if (navigator.serviceWorker?.controller)
          navigator.serviceWorker.ready.then((reg) =>
            reg.showNotification(r.label, { icon: '/bell.svg' }),
          )
        else
          try {
            new Notification(r.label)
          } catch {
            notice(r.label)
          }
      }
  }, [minute, p.alerts, data])
  const context = {
    data,
    change,
    now,
    today,
    open,
    inspect,
    go,
    account,
    accountOpen: () => show('Account'),
    notice,
    dirty: () => dirty.current,
  }
  const body = [
    <Dashboard />,
    <Daily />,
    <Insights finance />,
    <Events tab={tab} setTab={setTab} />,
    <Library group="knowledge" />,
    <Library group="links" />,
    <Calendar />,
    <Insights />,
    <Settings />,
  ][page]
  return (
    <Context.Provider value={context}>
      <div className={'workspace ' + (collapsed ? 'compact ' : '') + (menu ? 'menu' : '')}>
        {menu && (
          <button className="scrim" aria-label="Close navigation" onClick={() => toggle(false)} />
        )}
        <aside>
          <div className="brand">
            <img src="/bell.svg" width="34" alt="" />
            <span>
              Trackit<span>.</span>
            </span>
          </div>
          <div className="navigation" role="navigation" aria-label="Workspace">
            {pages.map((name, i) => {
              const Icon = icons[i]
              return (
                <div key={name}>
                  {[0, 4, 6].includes(i) && (
                    <small>{i === 0 ? 'Workspace' : i === 4 ? 'Library' : 'Insights'}</small>
                  )}
                  <button
                    title={name}
                    aria-current={page === i ? 'page' : undefined}
                    onClick={() => go(i)}
                  >
                    <Icon />
                    <span>{name}</span>
                  </button>
                </div>
              )
            })}
          </div>
          <div className="account">
            <button
              className="text"
              onClick={context.accountOpen}
              title={account ? 'Manage account' : 'Sign in to sync'}
            >
              <b className="avatar">{p.name.slice(0, 1).toUpperCase()}</b>
              <span>
                {p.name}
                <small>{account ? account.email : 'Local workspace'}</small>
              </span>
              <ChevronRight />
            </button>
          </div>
        </aside>
        <div className="body">
          <div className="top">
            <div className="tools">
              <button
                className="plain desktop"
                aria-label="Toggle sidebar"
                onClick={() => collapse(!collapsed)}
              >
                <PanelLeft />
              </button>
              <button className="plain mobile" aria-label="Menu" onClick={() => toggle(!menu)}>
                <Menu />
              </button>
              <h2>{pages[page]}</h2>
            </div>
            <div className="tools">
              <button
                className="plain iconsearch"
                aria-label="Search"
                aria-keyshortcuts="Control+k Meta+k"
                onClick={() => show('Search')}
              >
                <Search />
                <span>Search</span>
              </button>
              <button
                className="plain theme"
                aria-label="Change theme"
                onClick={() =>
                  change((a) => {
                    a.prefs.theme = dark ? 'Light' : 'Dark'
                  })
                }
              >
                {dark ? <Sun /> : <Moon />}
              </button>
              <button className="plain" aria-label="Notifications" onClick={() => show('Notifications')}>
                <Bell />
                {!!reminders.length && <i className="dot" />}
              </button>
            </div>
          </div>
          <div className={page === 0 ? 'page home' : 'page'} key={page}>
            {body}
            <button className="plain storage" onClick={account ? store.sync : context.accountOpen}>
              {account ? <Cloud /> : <HardDrive />}
              {status}
              {!account && ' · Sign in to sync'}
            </button>
          </div>
        </div>
      </div>
      {modal === 'Account' && <AccountForm close={close} />}
      {modal === 'Search' && (
        <Modal title="Search workspace" close={close}>
          <SearchBox value={q} set={search} />
          {pages.map(
            (name, i) =>
              name.toLowerCase().includes(q.toLowerCase()) && (
                <button key={i} className="item wide" onClick={() => go(i)}>
                  {name}
                  <ChevronRight />
                </button>
              ),
          )}
          {q &&
            groups.flatMap((g) =>
              data[g]
                .filter((x) => matches(x, q))
                .map((x) => (
                  <button
                    key={g + x.id}
                    className="item wide"
                    onClick={() => inspect({ group: g, id: x.id })}
                  >
                    {x.title}
                    <small>{g}</small>
                  </button>
                )),
            )}
          {q &&
            data.items
              .filter((e) => e.name.toLowerCase().includes(q.toLowerCase()))
              .map((e) => (
                <button
                  className="item wide"
                  key={e.id}
                  onClick={() => inspect({ group: 'items', id: e.id })}
                >
                  {e.name}
                  <small>Event</small>
                </button>
              ))}
        </Modal>
      )}
      {modal === 'Notifications' && (
        <Modal title="Today’s reminders" close={close}>
          {reminders.map((r, i) => (
            <button className="item wide" key={i} onClick={r.run}>
              {r.label}
              <small>{r.at.slice(-5)}</small>
            </button>
          ))}
          {!reminders.length && <p>No alerts scheduled for today.</p>}
          <button className="gap" onClick={() => go(8)}>
            Notification settings
          </button>
        </Modal>
      )}
      {selected && <Reader selection={selected} close={() => inspect(undefined)} />}
      {editor && <Editor {...editor} close={() => edit(undefined)} />}
      {msg && (
        <div role="status" className="toast">
          {msg}
        </div>
      )}
    </Context.Provider>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
