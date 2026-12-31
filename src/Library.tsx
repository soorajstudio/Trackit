import { useState } from 'react'
import {
  Bookmark,
  BookOpen,
  ExternalLink,
  Star,
  LayoutGrid,
  List,
  History,
  Download,
  PenLine,
} from 'lucide-react'
import { youtube, type Link, type Entry } from './model'
import { fmt, local } from './time'
import { Add, Choice, distinct, Empty, Modal, SearchBox, matches, useHub } from './ui'
import { statuses } from './Editor'
export function Library({ group }: { group: 'knowledge' | 'links' }) {
  const { data, open, change, now } = useHub(),
    p = data.prefs
  const saved = group === 'links'
  const [q, search] = useState(''),
    [cat, filter] = useState(''),
    [status, setStatus] = useState(''),
    [repo, select] = useState(''),
    [folder, setFolder] = useState('')
  const [order, sort] = useState('Recently added'),
    [list, toggle] = useState(false),
    [fav, only] = useState(false),
    [past, history] = useState(false)
  const [selected, view] = useState('')
  const all: (Entry | Link)[] = data[group]
  const key = (r: Entry | Link) => ('platform' in r ? r.platform : r.repository)
  const rows = all
    .filter(
      (x) =>
        matches(x, q) &&
        (!cat || cat === x.category) &&
        (!status || status === x.status) &&
        (!repo || repo === key(x)) &&
        (!folder || ('folder' in x && folder === x.folder)) &&
        (!fav || ('favourite' in x && x.favourite)),
    )
    .sort((a, b) =>
      order === 'Title'
        ? a.title.localeCompare(b.title)
        : order === 'Rating'
          ? (b as Entry).rating - (a as Entry).rating
          : order === 'Updated'
            ? b.updated.localeCompare(a.updated)
            : b.created.localeCompare(a.created),
    )
  const x = all.find((x) => x.id === selected)
  function show(item: Entry | Link) {
    if ('views' in item)
      change((a) => {
        a.links.find((v) => v.id === item.id)!.views.unshift(local(now))
      })
    view(item.id)
  }
  function star(item: Link) {
    change((a) => {
      a.links.find((x) => x.id === item.id)!.favourite = !item.favourite
    })
  }
  function edit(item: Entry | Link) {
    view('')
    open(group, item.id)
  }
  const src = x && youtube(x.url)
  const visits = rows
    .flatMap((v) => ('views' in v ? v.views.map((date) => ({ date, v })) : []))
    .sort((a, b) => b.date.localeCompare(a.date))
  return (
    <>
      <div className="between">
        <div className="tools">
          <SearchBox value={q} set={search} />
          <Choice
            label="Category"
            value={cat}
            set={filter}
            items={distinct(all.map((x) => x.category))}
            all="All categories"
          />
          <Choice
            label={saved ? 'Platform' : 'Repository'}
            value={repo}
            set={(r) => {
              select(r)
              setFolder('')
            }}
            items={distinct(all.map(key))}
            all={saved ? 'All platforms' : 'All repositories'}
          />
          {!saved && (
            <Choice
              label="Folder"
              value={folder}
              set={setFolder}
              items={distinct(
                data.knowledge.filter((x) => !repo || repo === x.repository).map((x) => x.folder),
              )}
              all="All folders"
            />
          )}
        </div>
        <Add group={group} />
      </div>
      <div className="tools">
        <Choice
          label="Status"
          value={status}
          set={setStatus}
          items={statuses[group]}
          all="All statuses"
        />
        <Choice
          label="Order"
          value={order}
          set={sort}
          items={['Recently added', 'Updated', 'Title', ...(saved ? [] : ['Rating'])]}
        />
        {saved && (
          <>
            <button aria-pressed={fav} onClick={() => only(!fav)}>
              <Star />
              Favourites
            </button>
            <button aria-pressed={past} onClick={() => history(!past)}>
              <History />
              View history
            </button>
          </>
        )}
        <button onClick={() => toggle(!list)}>
          {list ? <LayoutGrid /> : <List />}
          {list ? 'Grid' : 'List'} view
        </button>
      </div>
      {past ? (
        <section className="panel">
          {visits.map(({ date, v }, i) => (
            <button className="item wide" key={i} onClick={() => show(v)}>
              {v.title}
              <small>{fmt(date, p)}</small>
            </button>
          ))}
          {!visits.length && <Empty>No matching visits.</Empty>}
        </section>
      ) : (
        <div className={'collection ' + (list ? 'lines' : '')}>
          {rows.map((r) => {
            const vid = youtube(r.url)
            const thumb =
              'thumbnail' in r
                ? r.thumbnail || (vid ? 'https://i.ytimg.com/vi/' + vid + '/hqdefault.jpg' : '')
                : r.files.find((f) => f.data.startsWith('data:image/'))?.data
            return (
              <article className="panel resource" key={r.id}>
                {thumb && (p.previews || thumb.startsWith('data:')) ? (
                  <img
                    className="thumb"
                    src={thumb}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    alt=""
                    onError={(e) => (e.currentTarget.hidden = true)}
                  />
                ) : (
                  <div className="stamp">{saved ? <Bookmark /> : <BookOpen />}</div>
                )}
                <button className="grow text" onClick={() => show(r)}>
                  <small>
                    {[key(r), 'folder' in r && r.folder, r.category, r.sub].filter(Boolean).join(' / ')}
                  </small>
                  <h3>{r.title}</h3>
                  <p>{('description' in r && r.description) || r.notes || r.url}</p>
                  <small>{r.tags}</small>
                </button>
                <div className="tools">
                  <span className="chip">{r.status}</span>
                  {'rating' in r && r.rating > 0 && <small>★ {r.rating}/5</small>}
                  {'favourite' in r && (
                    <button aria-label="Favourite" aria-pressed={r.favourite} onClick={() => star(r)}>
                      <Star />
                    </button>
                  )}
                  <button aria-label={'Edit ' + r.title} className="plain" onClick={() => edit(r)}>
                    <PenLine />
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}
      {!past && !rows.length && (
        <section className="panel">
          <Empty>
            {all.length
              ? 'No matches. Try a different filter.'
              : saved
                ? 'Keep useful links together.'
                : 'Create a repository by adding your first entry.'}
          </Empty>
        </section>
      )}
      {x && (
        <Modal title={x.title} close={() => view('')}>
          <div className="stack">
            <small>
              {key(x)} · {x.status} · Added {fmt(x.created, p)} · Updated {fmt(x.updated, p)}
            </small>
            {p.previews && src && (
              <iframe
                allowFullScreen
                title={x.title}
                src={'https://www.youtube-nocookie.com/embed/' + src}
              />
            )}
            {x.url && (
              <a target="_blank" rel="noopener noreferrer" href={x.url}>
                Open original <ExternalLink />
              </a>
            )}
            {'description' in x && <p>{x.description}</p>}
            <p className="prose">{x.notes}</p>
            <small>{x.tags}</small>
            {'fields' in x &&
              Object.entries(x.fields).map(([k, v]) => (
                <p key={k}>
                  <b>{k}</b> {v}
                </p>
              ))}
            {'files' in x &&
              x.files.map((f, i) => (
                <div key={i}>
                  {f.data.startsWith('data:image/') && (
                    <img className="photo" src={f.data} alt={f.name} />
                  )}
                  <a href={f.data} download={f.name}>
                    <Download />
                    {f.name}
                  </a>
                </div>
              ))}
            <div className="tools">
              <button onClick={() => edit(x)}>Edit</button>
              {('views' in x ? ['Watched', 'Read'] : ['Completed']).map((status) => (
                <button
                  className="primary"
                  key={status}
                  onClick={() => {
                    change((a) => {
                      const row = a[group].find((v) => v.id === x.id)!
                      row.status = status
                      row.completed = row.updated = local(now)
                    })
                    view('')
                  }}
                >
                  Mark {status.toLowerCase()}
                </button>
              ))}
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
