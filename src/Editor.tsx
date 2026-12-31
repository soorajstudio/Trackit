import { useState } from 'react'
import { Trash2, Archive, Undo2 } from 'lucide-react'
import {
  type Group,
  type RecordItem,
  type Task,
  type Link,
  type Tx,
  type Entry,
  repeats,
  uid,
} from './model'
import { local } from './time'
import { Modal, useHub, distinct, names } from './ui'
import { SuggestionField } from './SuggestionField'
export const statuses = {
  knowledge: ['Want to Explore', 'Exploring', 'Completed', 'Currently Using'],
  links: ['Unread', 'In progress', 'Watched', 'Read'],
}
export const aiFields = [
  'AI provider',
  'Model name',
  'Capabilities',
  'Pricing',
  'Use cases',
  'Advantages',
  'Limitations',
  'Experience',
  'Comparison',
]
export const finished = (s: string) => ['Completed', 'Watched', 'Read'].includes(s)
export function Editor({
  group,
  id,
  day,
  close,
}: {
  group: Group
  id?: string
  day?: string
  close: () => void
}) {
  const { data, change, today, now } = useHub()
  const item = data[group].find((x) => x.id === id)
  const record = item as unknown as Record<string, string> | undefined
  const [error, fail] = useState(''),
    [busy, saving] = useState(false)
  const [cat, setCat] = useState(item?.category || ''),
    [repo, setRepo] = useState(record?.repository || '')
  const [fields, setFields] = useState(
    Object.entries((item as Entry)?.fields || {}).filter(([k]) => !aiFields.includes(k)),
  )
  const [files, setFiles] = useState((item as Entry)?.files || [])
  const [repeat, setRepeat] = useState((item as Task)?.repeat || 'Daily')
  const task = group === 'tasks',
    tx = group === 'transactions',
    note = group === 'knowledge',
    link = group === 'links'
  const newLink = link && !id
  const choices = data.labels.filter((x) => x.group === group)
  const rows = data[group]
  const items = distinct([...choices.map((x) => x.name), ...rows.map((x) => x.category)])
  const subs = distinct([
    ...choices.filter((x) => x.name === cat).map((x) => x.sub),
    ...rows.filter((x) => x.category === cat).map((x) => x.sub),
  ])
  const repositories = distinct([
    ...data.folders.map((x) => x.name),
    ...data.knowledge.map((x) => x.repository),
  ])
  const folders = distinct([
    ...data.folders.filter((x) => x.name === repo).map((x) => x.folder),
    ...data.knowledge.filter((x) => x.repository === repo).map((x) => x.folder),
  ])
  function field(
    key: string,
    label: string,
    type = 'text',
    required = false,
    def = '',
    list?: string[],
  ) {
    if (list) {
      return (
        <SuggestionField
          name={key}
          label={label}
          initial={record?.[key] ?? def}
          required={required}
          choices={list}
          onChange={key === 'category' ? setCat : key === 'repository' ? setRepo : undefined}
        />
      )
    }
    return (
      <label>
        {label}
        <input
          name={key}
          type={type}
          required={required}
          defaultValue={record?.[key] ?? def}
          step={type === 'number' ? '0.01' : undefined}
          min={type === 'number' ? 0.01 : undefined}
          pattern={type === 'url' ? 'https?://.+' : undefined}
        />
      </label>
    )
  }
  function select(key: string, label: string, list: readonly string[], def?: string) {
    return (
      <label>
        {label}
        <select name={key} defaultValue={record?.[key] ?? def}>
          {list.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
    )
  }
  async function submit(form: HTMLFormElement) {
    saving(true)
    fail('')
    try {
      const fd = new FormData(form)
      const val = (n: string) => String(fd.get(n) || '').trim()
      const base = {
        id: id || uid(),
        title: val('title'),
        notes: val('notes'),
        category: val('category'),
        sub: val('sub'),
      }
      const stamp = local(now)
      const status = val('status')
      const resource = {
        ...base,
        created: record?.created || stamp,
        updated: stamp,
        url: val('url'),
        tags: val('tags'),
        status,
        completed: finished(status) ? record?.completed || stamp : undefined,
      }
      let x: RecordItem
      if (task) {
        const t = item as Task | undefined
        x = {
          ...base,
          start: val('start'),
          time: val('time'),
          priority: val('priority'),
          repeat,
          interval: repeat === 'Once' ? 1 : Number(val('interval')),
          reminder: val('reminder'),
          notify: '',
          archived: t?.archived,
          log: t?.log || {},
        } satisfies Task
      } else if (tx) {
        x = {
          ...base,
          amount: Number(val('amount')),
          type: val('type') as Tx['type'],
          method: val('method'),
          date: val('date'),
        } satisfies Tx
      } else if (note) {
        const attachments = [...files]
        for (const file of fd.getAll('files') as File[]) {
          if (!file.size) continue
          if (file.size > 2 * 1024 * 1024) throw Error('Choose files up to 2 MB each.')
          const data = await new Promise<string>((ok, no) => {
            const r = new FileReader()
            r.onload = () => ok(String(r.result))
            r.onerror = no
            r.readAsDataURL(file)
          })
          attachments.push({ name: file.name, data })
        }
        const extra = [...aiFields.map((k) => [k, val(k)]), ...fields].filter(
          ([k, v]) => k.trim() && v.trim(),
        )
        if (new Set(extra.map(([k]) => k)).size !== extra.length)
          throw Error('Give each custom field a unique name.')
        x = {
          ...resource,
          description: val('description'),
          repository: repo.trim(),
          folder: val('folder'),
          rating: Number(val('rating')),
          fields: Object.fromEntries(extra),
          files: attachments,
        } satisfies Entry
      } else {
        const host = new URL(val('url')).hostname.replace(/^www\./, '')
        const platform =
          val('platform') ||
          (
            {
              'youtu.be': 'YouTube',
              'youtube.com': 'YouTube',
              'instagram.com': 'Instagram',
              'github.com': 'GitHub',
              'linkedin.com': 'LinkedIn',
            } as Record<string, string>
          )[host] ||
          host
        x = {
          ...resource,
          thumbnail: val('thumbnail'),
          platform,
          favourite: fd.has('favourite'),
          views: (item as Link)?.views || [],
        } satisfies Link
      }
      change((a) => {
        const list: RecordItem[] = a[group]
        if (id) {
          const i = list.findIndex((r) => r.id === id)
          if (i < 0) throw Error('This record was removed. Reopen the list.')
          list[i] = x
        } else list.unshift(x)
        if (
          cat.trim() &&
          !a.labels.some((c) => c.group === group && c.name === base.category && c.sub === base.sub)
        )
          a.labels.push({ group, name: base.category, sub: base.sub })
        if (
          'repository' in x &&
          !a.folders.some((c) => c.name === x.repository && c.folder === x.folder)
        )
          a.folders.push({ name: x.repository, folder: x.folder })
      })
      close()
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Unable to save. Check your files.')
      saving(false)
    }
  }
  function remove() {
    if (confirm('Delete this ' + names[group] + ' and its history?')) {
      change((a) => {
        const list = a[group]
        const i = list.findIndex((x) => x.id === id)
        if (i >= 0) list.splice(i, 1)
      })
      close()
    }
  }
  const archived = (item as Task)?.archived
  return (
    <Modal title={(id ? 'Edit ' : 'New ') + names[group]} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit(e.currentTarget)
        }}
      >
        {field('title', 'Title', 'text', true)}
        {task && (
          <>
            <div className="pair">
              {field('start', 'Start date', 'date', true, day || today)}
              {select('priority', 'Priority', ['Low', 'Medium', 'High'], 'Medium')}
            </div>
            <div className="pair">
              <label>
                Repeat
                <select
                  name="repeat"
                  value={repeat}
                  onChange={(e) => setRepeat(e.target.value as Task['repeat'])}
                >
                  {repeats.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </label>
              {repeat !== 'Once' && (
                <label>
                  Every ({repeat === 'Daily' ? 'days' : repeat.slice(0, -2).toLowerCase() + 's'})
                  <input
                    name="interval"
                    type="number"
                    required
                    min="1"
                    max="365"
                    defaultValue={record?.interval || 1}
                  />
                </label>
              )}
            </div>
            <div className="pair">
              {field('time', 'Deadline', 'time')}
              {field('reminder', 'Remind at', 'time')}
            </div>
          </>
        )}
        {tx && (
          <>
            <div className="pair">
              {select('type', 'Type', ['Expense', 'Income'])}
              {field('amount', 'Amount (' + data.prefs.currency + ')', 'number', true)}
            </div>
            <div className="pair">
              {field('date', 'Date and time', 'datetime-local', true, (day || today) + stampTime(now))}
              {field('method', 'Payment method', 'text', true, 'UPI', [
                'UPI',
                'Cash',
                'Card',
                'Bank transfer',
              ])}
            </div>
          </>
        )}
        {(note || link) && field('url', 'Website URL', 'url', link)}
        {note && (
          <>
            <div className="pair">
              {field('repository', 'Repository', 'text', true, '', repositories)}
              {field('folder', 'Folder', 'text', false, '', folders)}
            </div>
            {field('description', 'Description')}
          </>
        )}
        {link && (
          <div className="pair">
            {field('platform', 'Platform (auto if blank)', 'text', false, '', [
              'Instagram',
              'YouTube',
              'GitHub',
              'LinkedIn',
              'Website',
              'Article',
              'Course',
            ])}
            {newLink
              ? field('category', 'Category', 'text', false, '', items)
              : field('thumbnail', 'Thumbnail URL', 'url')}
          </div>
        )}
        {!newLink && (
          <div className="pair">
            {field('category', 'Category', 'text', false, '', items)}
            {field('sub', 'Subcategory', 'text', false, '', subs)}
          </div>
        )}
        {(link || note) && (
          <>
            <div className="pair">
              {select('status', 'Status', note ? statuses.knowledge : statuses.links)}
              {note ? (
                select('rating', 'Rating out of 5', ['0', '1', '2', '3', '4', '5'])
              ) : (
                <label className="inline">
                  <input type="checkbox" name="favourite" defaultChecked={(item as Link)?.favourite} />
                  Favourite
                </label>
              )}
            </div>
            {!newLink && field('tags', 'Tags (comma separated)')}
          </>
        )}
        <label>
          Notes
          <textarea name="notes" defaultValue={item?.notes} />
        </label>
        {note && (
          <>
            <label>
              Images & attachments · 2 MB each
              <input type="file" multiple name="files" />
            </label>
            {files.map((f, i) => (
              <button key={i} type="button" onClick={() => setFiles(files.filter((v) => v !== f))}>
                Remove {f.name}
              </button>
            ))}
            <details>
              <summary>AI details</summary>
              <div className="pair">
                {aiFields.map((k) => (
                  <label key={k}>
                    {k}
                    <input name={k} defaultValue={(item as Entry)?.fields[k]} />
                  </label>
                ))}
              </div>
            </details>
            {fields.map((pair, i) => (
              <div key={i} className="tools">
                {pair.map((v, j) => (
                  <input
                    key={j}
                    aria-label={j ? 'Value' : 'Field name'}
                    placeholder={j ? 'Value' : 'Field name'}
                    value={v}
                    onChange={(e) =>
                      setFields(
                        fields.map((p, n) =>
                          n === i
                            ? (p.map((s, m) => (m === j ? e.target.value : s)) as [string, string])
                            : p,
                        ),
                      )
                    }
                  />
                ))}
                <button
                  aria-label="Remove field"
                  type="button"
                  onClick={() => setFields(fields.filter((p) => p !== pair))}
                >
                  <Trash2 />
                </button>
              </div>
            ))}
            <button type="button" onClick={() => setFields([...fields, ['', '']])}>
              Add custom field
            </button>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="foot">
          <button disabled={busy} className="primary">
            Save {names[group]}
          </button>
          {id && task && (
            <button
              type="button"
              onClick={() => {
                change((a) => {
                  a.tasks.find((t) => t.id === id)!.archived = archived ? undefined : today
                })
                close()
              }}
            >
              {archived ? <Undo2 /> : <Archive />}
              {archived ? 'Restore' : 'Archive'}
            </button>
          )}
          {id && (
            <button className="danger" type="button" onClick={remove}>
              <Trash2 />
              Delete
            </button>
          )}
        </div>
      </form>
    </Modal>
  )
}
function stampTime(now: ReturnType<typeof useHub>['now']) {
  return 'T' + now.toFormat('HH:mm')
}
