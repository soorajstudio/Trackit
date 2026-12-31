import { useState } from 'react'
import { ArrowUp, ArrowDown, Download, Upload, Trash2, PenLine, Cloud, Printer } from 'lucide-react'
import { cloud, readLocal } from './storage'
import { useHub, Modal, Choice } from './ui'
import { groups, merge, restore, fresh, type Data, type Group } from './model'
import { csv, download, backup, printReport, report } from './reports'

export function AccountForm({ close }: { close: () => void }) {
  const { account, dirty } = useHub()
  const [signup, register] = useState(false),
    [msg, message] = useState(''),
    [busy, wait] = useState(false)
  async function auth(f: HTMLFormElement) {
    if (!cloud) return
    if (dirty()) {
      message('Wait for changes to save first.')
      return
    }
    const fd = new FormData(f),
      email = String(fd.get('email')).trim(),
      password = String(fd.get('password'))
    wait(true)
    try {
      const res = account
        ? await cloud.auth.updateUser({ password })
        : signup
          ? await cloud.auth.signUp({ email, password })
          : await cloud.auth.signInWithPassword({ email, password })
      if (res.error) message(res.error.message)
      else if (account) {
        message('Password changed.')
        f.reset()
      } else if (signup && !res.data.user?.confirmed_at)
        message('Check your email to confirm your account, then sign in.')
      else close()
    } catch {
      message('Could not reach the account service.')
    } finally {
      wait(false)
    }
  }
  return (
    <Modal
      close={close}
      title={account ? 'Your account' : signup ? 'Create account' : 'Sign in to sync'}
    >
      {!cloud ? (
        <p>Add the Supabase URL and publishable key to .env.local to enable accounts.</p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            auth(e.currentTarget)
          }}
        >
          <p>
            {account
              ? account.email
              : 'Your cloud workspace is separate. Bring local data across in Settings after signing in.'}
          </p>
          {!account && (
            <label>
              Email
              <input type="email" name="email" required autoComplete="email" />
            </label>
          )}
          <label>
            {account ? 'New password' : 'Password'}
            <input
              type="password"
              name="password"
              minLength={signup || account ? 8 : 1}
              required
              autoComplete={signup || account ? 'new-password' : 'current-password'}
            />
          </label>
          {account && (
            <small>Changing your password also affects other apps sharing this Supabase account.</small>
          )}
          <button disabled={busy} className="primary">
            {account ? 'Change password' : signup ? 'Create account' : 'Sign in'}
          </button>
          {account ? (
            <button
              type="button"
              onClick={async () => {
                if (dirty()) {
                  message('Save changes before signing out.')
                  return
                }
                const { error } = await cloud!.auth.signOut({ scope: 'local' })
                if (error) message(error.message)
                else close()
              }}
            >
              Sign out on this device
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                register(!signup)
                message('')
              }}
            >
              {signup ? 'I have an account' : 'Create account'}
            </button>
          )}
          <p role="status">{msg}</p>
        </form>
      )}
    </Modal>
  )
}
export function Customize() {
  const {
    data: { prefs: p },
    change,
  } = useHub()
  function move(i: number, n: number) {
    change((a) => {
      const rows = a.prefs.order
      rows.splice(i + n, 0, ...rows.splice(i, 1))
    })
  }
  return (
    <div>
      {p.order.map((w, i) => (
        <div className="item" key={w}>
          <label className="inline grow">
            <input
              type="checkbox"
              checked={!p.hidden.includes(w)}
              onChange={(e) =>
                change((a) => {
                  a.prefs.hidden = e.target.checked ? p.hidden.filter((x) => x !== w) : [...p.hidden, w]
                })
              }
            />
            {w}
          </label>
          <button aria-label={'Move ' + w + ' up'} disabled={!i} onClick={() => move(i, -1)}>
            <ArrowUp />
          </button>
          <button
            aria-label={'Move ' + w + ' down'}
            disabled={i === p.order.length - 1}
            onClick={() => move(i, 1)}
          >
            <ArrowDown />
          </button>
        </div>
      ))}
    </div>
  )
}
function Labels() {
  const { data, change, go } = useHub()
  const [group, set] = useState<Group | 'folders'>('tasks')
  const folders = group === 'folders'
  const rows = folders
    ? data.folders.map((x) => ({ name: x.name, sub: x.folder }))
    : data.labels.filter((x) => x.group === group)
  function update(index: number, remove = false) {
    const old = rows[index]
    if (remove && !confirm('Remove this suggestion? Existing records will keep their labels.')) return
    const name = remove ? '' : prompt(folders ? 'Repository' : 'Category', old?.name)?.trim()
    if (!remove && !name) return
    const sub = remove
      ? ''
      : prompt(folders ? 'Folder (optional)' : 'Subcategory (optional)', old?.sub || '')?.trim()
    if (sub === undefined || name === undefined) return
    if (!remove && rows.some((r) => r.name === name && r.sub === sub)) return
    change((a) => {
      if (group === 'folders') {
        if (old) {
          a.folders = a.folders.filter((x) => x.name !== old.name || x.folder !== old.sub)
          if (!remove)
            for (const r of a.knowledge)
              if (r.repository === old.name && r.folder === old.sub) {
                r.repository = name
                r.folder = sub
              }
        }
        if (!remove) a.folders.push({ name, folder: sub })
      } else {
        if (old) {
          a.labels = a.labels.filter(
            (x) => x.group !== group || x.name !== old.name || x.sub !== old.sub,
          )
          if (!remove)
            for (const r of a[group])
              if (r.category === old.name && r.sub === old.sub) {
                r.category = name
                r.sub = sub
              }
        }
        if (!remove) a.labels.push({ name, sub, group })
      }
    })
  }
  return (
    <section className="panel">
      <h3>Categories & folders</h3>
      <div className="tools gap">
        <Choice
          label="Section"
          items={[...groups, 'folders']}
          value={group}
          set={(s) => set(s as typeof group)}
        />
        <button onClick={() => update(-1)}>Add</button>
        <button onClick={() => go(3)}>Event presets</button>
      </div>
      {rows.map((r, i) => (
        <div className="item" key={i}>
          <span className="grow">
            {r.name}
            {r.sub && ' / ' + r.sub}
          </span>
          <button className="plain" aria-label="Rename" onClick={() => update(i)}>
            <PenLine />
          </button>
          <button className="plain" aria-label="Delete" onClick={() => update(i, true)}>
            <Trash2 />
          </button>
        </div>
      ))}
    </section>
  )
}
export function Settings() {
  const { account, data, change, accountOpen, notice } = useHub(),
    p = data.prefs
  const [pending, set] = useState<Data>()
  const [alert, error] = useState('')
  const zones = Array.from(new Set([p.zone, 'UTC', ...Intl.supportedValuesOf('timeZone')]))
  function select(k: 'theme' | 'zone' | 'currency' | 'format', label: string, items: string[]) {
    return (
      <label>
        {label}
        <Choice
          label={label}
          value={p[k]}
          set={(s) => change((a) => Object.assign(a.prefs, { [k]: s }))}
          items={items}
        />
      </label>
    )
  }
  async function load(file?: File) {
    try {
      const incoming = file
        ? restore(JSON.parse(await file.text()), fresh(window.eventsUI.defaults))
        : await readLocal()
      set(incoming)
      error('')
    } catch {
      error('Invalid or unreadable Trackit backup. Nothing was changed.')
    }
  }
  return (
    <div className="split">
      <div className="stack">
        <section className="panel stack">
          <h3>Profile & preferences</h3>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const name = String(new FormData(e.currentTarget).get('name')).trim()
              if (name) {
                change((a) => {
                  a.prefs.name = name
                })
                notice('Profile saved')
              }
            }}
          >
            <label>
              Display name
              <input key={p.name} required name="name" maxLength={64} defaultValue={p.name} />
            </label>
            <button>Save name</button>
          </form>
          <div className="pair">
            {select('theme', 'Theme', ['System', 'Light', 'Dark'])}
            {select('currency', 'Currency', Intl.supportedValuesOf('currency'))}
          </div>
          {select('zone', 'Time zone', zones)}
          {select('format', 'Date format', ['dd MMM yyyy', 'MM/dd/yyyy', 'yyyy-MM-dd'])}
          <small>Times follow the selected zone. Changing currency keeps the amounts unchanged.</small>
          <label className="inline">
            <input
              type="checkbox"
              checked={p.alerts}
              onChange={async (e) => {
                const on = e.target.checked
                if (
                  on &&
                  (!('Notification' in window) || (await Notification.requestPermission()) !== 'granted')
                ) {
                  notice('Allow notifications in browser settings.')
                  return
                }
                change((a) => {
                  a.prefs.alerts = on
                })
              }}
            />
            Notifications while Trackit is open
          </label>
          <label className="inline">
            <input
              type="checkbox"
              checked={p.previews}
              onChange={(e) =>
                change((a) => {
                  a.prefs.previews = e.target.checked
                })
              }
            />
            Allow remote images and video embeds
          </label>
        </section>
        <Labels />
      </div>
      <div className="stack">
        <section className="panel stack">
          <h3>Account & privacy</h3>
          <p>
            {account
              ? account.email
              : 'Data stays in this browser. Anyone using this browser profile can access it.'}
          </p>
          <div className="tools">
            <button className="primary" onClick={accountOpen}>
              <Cloud />
              {account ? 'Manage account' : 'Sign in to sync'}
            </button>
            {account && <button onClick={() => load()}>Import local workspace</button>}
          </div>
        </section>
        <section className="panel stack">
          <h3>Backup & reports</h3>
          <p>JSON includes your notes, files, history and settings. Store it privately.</p>
          <div className="tools">
            <button onClick={() => backup(data)}>
              <Download />
              JSON backup
            </button>
            <button onClick={() => document.getElementById('restore')?.click()}>
              <Upload />
              Restore JSON
            </button>
            <input
              id="restore"
              hidden
              type="file"
              accept=".json"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) load(file)
                e.target.value = ''
              }}
            />
            <button onClick={() => download(csv(report(data)), 'text/csv', 'report.csv')}>
              CSV report
            </button>
            <button onClick={() => printReport(report(data))}>
              <Printer />
              Print / PDF
            </button>
          </div>
          {alert && <p role="alert">{alert}</p>}
        </section>
        <section className="panel">
          <h3>Dashboard widgets</h3>
          <Customize />
        </section>
      </div>
      {pending && (
        <Modal title="Restore workspace" close={() => set(undefined)}>
          <div className="stack">
            <p>
              Import into {account ? account.email : 'local storage'}. Merge keeps your current settings
              and matching records. Replace downloads a backup first.
            </p>
            <button
              className="primary"
              onClick={() => {
                change((a) => Object.assign(a, merge(a, pending)))
                set(undefined)
                notice('Backup merged')
              }}
            >
              Merge
            </button>
            <button
              className="danger"
              onClick={() => {
                if (confirm('Replace the entire current Trackit workspace?')) {
                  backup(data)
                  change((a) => Object.assign(a, pending))
                  set(undefined)
                  notice('Workspace restored')
                }
              }}
            >
              Replace workspace
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
