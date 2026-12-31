const $ = (id) => document.getElementById(id)
const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`

const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const uid = () =>
  crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)

const defaults = [
  [
    'Manga',
    [
      { name: 'One Piece', period: 'weekly' },
      { name: 'Blue Lock', period: 'weekly' },
    ],
  ],
  ['Anime', [{ name: 'Solo Leveling', period: 'weekly' }]],
  [
    'Games',
    [
      { name: 'eFootball', tags: ['50 coin reward', 'Updates', 'Selection Contract', 'Chance Deal'] },
      { name: 'UNO', tags: ['Weekly Rewards', 'Season Pass', 'Updates'] },
    ],
  ],
  ['Daily things', ['Buy from shop', 'Family requests', 'Personal tasks', 'Habits']],
  ['Office', ['Meetings', 'Projects', 'Deadlines']],
  ['Movies', ['OTT Release', 'Trailer Release', 'Theatre Release']],
  ['Birthdays', ['Family', 'Friends']],
  ['Anniversaries', []],
  ['Education', []],
  ['Personal', []],
  ['Festivals', []],
].map(([name, subs], i) => ({
  id: 'c' + i,
  name,
  subs: subs.map((s) => (typeof s === 'string' ? { id: uid(), name: s } : { id: uid(), ...s })),
}))

let data, page, commit, timing
let filter = '',
  sub = '',
  status = '',
  query = '',
  sort = 'date',
  listMode = false
function initializeEvents(snapshot, update, clock, tab) {
  if (commit !== update) {
    filter = sub = status = query = ''
    listMode = false
    sort = 'date'
  }
  commit = update
  data = structuredClone(snapshot)
  timing = clock
  page = tab
  render()
}
function save() {
  try {
    commit(structuredClone(data))
  } catch (e) {
    alert(e.message)
    return
  }
  render()
}
function next(x) {
  return timing.next(x)
}
function render() {
  if ($('content')) renderContent(cardPositions())
}
window.eventsUI = { initializeEvents, edit, category, defaults }
function cat(x) {
  return data.categories.find((c) => c.id === x.cat)
}

function catById(id) {
  return data.categories.find((c) => c.id === id)
}

function state(x) {
  if (x.done) return 'Completed'
  if (!x.date) return 'Pending'
  return next(x) <= Date.now() ? 'Overdue' : 'Upcoming'
}

function opts(arr, v) {
  return arr
    .map(([id, n]) => `<option value="${esc(id)}" ${id === v ? 'selected' : ''}>${esc(n)}</option>`)
    .join('')
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
function cardPositions() {
  const positions = new Map()
  if (!reduceMotion.matches) {
    document.querySelectorAll('#cards > .tile').forEach((card) => {
      positions.set(card.dataset.group, {
        rect: card.getBoundingClientRect(),
        status: card.dataset.status,
      })
    })
  }
  return positions
}

function moveIntoPlace(element, oldRect, delay = 0) {
  if (reduceMotion.matches || !element.animate) return
  const rect = element.getBoundingClientRect()
  if (rect.bottom < 0 || rect.top > innerHeight) return
  const slide = oldRect && oldRect.top < innerHeight && oldRect.bottom > 0
  const scale = slide && element.classList.contains('tab-line') ? oldRect.width / rect.width : 1
  const x = slide ? oldRect.left - rect.left : 0
  const y = slide ? oldRect.top - rect.top : 12
  if (!x && !y && scale === 1) return
  element.animate(
    [
      { transform: `translate(${x}px, ${y}px) scaleX(${scale})`, opacity: slide ? 1 : 0.25 },
      { transform: 'translate(0, 0) scaleX(1)', opacity: 1 },
    ],
    {
      duration: 380,
      easing: 'cubic-bezier(.22, 1, .36, 1)',
      delay: slide ? 0 : delay,
      fill: 'backwards',
    },
  )
}

function emptyView(symbol, title, description = '') {
  return `<div class="tile empty">
    <span class="empty-art">${icon(symbol)}</span>
    <h3>${title}</h3>${description && `<p>${description}</p>`}
  </div>`
}

function renderContent(previous) {
  if (page === 'Categories') {
    $('content').innerHTML = `<div class="grid category-grid">
        ${
          data.categories
            .map(
              (c, i) => `<section class="tile category" style="--order:${Math.min(i, 5)}">
          <div class="row"><button onclick="category('${c.id}')">Rename</button><button onclick="removeCategory('${c.id}')">Delete</button></div><h3><span class="badge-icon">${icon('folder')}</span>${esc(c.name)}</h3>
          <div class="row">
            ${c.subs.map((s) => `<button onclick="editPreset('${c.id}','${s.id}')">${esc(s.name)}</button>`).join('')}
            <button class="add-option" onclick="addPreset('${c.id}')" title="Add new" aria-label="Add new to ${esc(c.name)}">${icon('plus')}</button>
          </div>
        </section>`,
            )
            .join('') || emptyView('folder', 'No categories yet.')
        }
      </div>`
    return
  }

  if (page === 'Recycle bin') {
    $('content').innerHTML =
      data.trash
        .map(
          (x, i) => `<div class="tile deleted" style="--order:${Math.min(i, 5)}">
      ${timing.previews && x.cover ? '<img class="event-photo" referrerpolicy="no-referrer" src="' + esc(x.cover) + '" alt="">' : ''}<h3>${esc(x.name)}</h3>
      <div class="row">
        <button onclick="restore('${x.id}')">${icon('restore')}Restore</button>
        <button class="danger" onclick="purge('${x.id}')">${icon('trash')}Delete forever</button>
      </div>
    </div>`,
        )
        .join('') || emptyView('trash', 'Recycle bin is empty.')
    return
  }

  $('content').innerHTML = `
    <div class="stats">
      ${[
        ['Total', data.items.length],
        ['Recurring', data.items.filter((x) => x.repeat !== 'Once').length],
        ['Completed', data.items.filter((x) => x.done).length],
      ]
        .map(
          ([n, v], i) =>
            `<div class="tile"><span class="badge-icon">${icon(['bell', 'repeat', 'check'][i])}</span><div><small>${n}</small><b>${v}</b></div></div>`,
        )
        .join('')}
    </div>
    <div class="row"><h2 class="list-title">My reminders</h2><button onclick="listMode=!listMode;render()">${listMode ? 'Grid' : 'List'} view</button></div>
    <div class="filters">
      <div class="field">${icon('search')}<input aria-label="Search reminders" placeholder="Search reminders" value="${esc(query)}" oninput="query=this.value;cards()"></div>
      <select aria-label="Category" onchange="filter=this.value;sub='';render()">${opts([['', 'All categories'], ...data.categories.map((c) => [c.id, c.name])], filter)}</select>
      <select aria-label="Subcategory" onchange="sub=this.value;cards()">${opts([['', 'All subcategories'], ...(data.categories.find((c) => c.id === filter)?.subs || []).map((s) => [s.id, s.name])], sub)}</select>
      <select aria-label="Status" onchange="status=this.value;cards()">${opts([['', 'All statuses'], ...['Upcoming', 'Pending', 'Overdue', 'Completed'].map((s) => [s, s])], status)}</select>
      <select aria-label="Sort reminders" onchange="sort=this.value;cards()">${opts(
        [
          ['date', 'Nearest countdown'],
          ['name', 'Name'],
          ['priority', 'Priority'],
        ],
        sort,
      )}</select>
    </div>
    <div id="cards" class="grid ${listMode ? 'single' : ''}"></div>`
  cards(previous)
}

function cards(previous = cardPositions()) {
  if (!$('cards')) return
  const q = query.toLowerCase()
  let a = data.items.filter(
    (x) =>
      (!filter || x.cat === filter) &&
      (!sub || x.sub === sub) &&
      (!status || state(x) === status) &&
      (x.name.toLowerCase().includes(q) ||
        (x.notes || '').toLowerCase().includes(q) ||
        (x.meta?.entity || '').toLowerCase().includes(q)),
  )
  const nowMs = Date.now()
  const dateRank = (x) => {
    if (x.done) return 3
    if (!x.date) return 2
    return next(x) > nowMs ? 0 : 1
  }
  a.sort((a, b) => {
    if (sort === 'name') return a.name.localeCompare(b.name)
    if (sort === 'priority')
      return (
        ['High', 'Medium', 'Low'].indexOf(a.priority) - ['High', 'Medium', 'Low'].indexOf(b.priority)
      )
    const ra = dateRank(a),
      rb = dateRank(b)
    if (ra !== rb) return ra - rb
    return ra === 1 ? next(b) - next(a) : next(a) - next(b)
  })
  nextExpiry = a.reduce((min, x) => {
    if (!x.date || x.done) return min
    const deadline = next(x)
    return deadline > Date.now() ? Math.min(min, deadline) : min
  }, Infinity)
  const groups = []
  const groupMap = new Map()
  a.forEach((x) => {
    const ent = (x.meta?.entity || '').trim().toLowerCase()
    const key = listMode ? x.id : (x.cat || '') + '::' + (ent ? 'e:' + ent : x.sub ? 's:' + x.sub : 'c')
    if (!groupMap.has(key)) {
      const g = { key, items: [] }
      groupMap.set(key, g)
      groups.push(g)
    }
    groupMap.get(key).items.push(x)
  })

  $('cards').innerHTML =
    groups
      .map((g) => {
        if (g.items.length === 1) {
          const x = g.items[0]
          const c = cat(x)
          const sName = c?.subs.find((s) => s.id === x.sub)?.name
          const tagText = [c?.name || 'Uncategorized', sName || x.meta?.detail || 'General']
            .filter(Boolean)
            .join(' / ')
          const badges = [
            x.meta?.entity ? `<span class="meta-badge">${esc(x.meta.entity)}</span>` : '',
            x.meta?.platform ? `<span class="meta-badge">${esc(x.meta.platform)}</span>` : '',
            x.meta?.forWho ? `<span class="meta-badge">For: ${esc(x.meta.forWho)}</span>` : '',
            x.meta?.chapter ? `<span class="meta-badge">${esc(x.meta.chapter)}</span>` : '',
          ].join('')
          const scheduleLabel =
            x.repeat === 'Once'
              ? 'Once'
              : x.interval > 1
                ? `Every ${x.interval} ${x.repeat === 'Weekly' ? 'weeks' : x.repeat === 'Daily' ? 'days' : x.repeat === 'Monthly' ? 'months' : 'years'}`
                : x.repeat
          const clockHtml = x.date
            ? `<div class="clock" data-id="${x.id}"></div><small>${timing.display(next(x))}</small>`
            : `<div class="clock-none">${x.done ? 'Completed' : 'No due date (anytime)'}</div>`

          const progress = state(x)
          return `<article class="tile reminder" data-group="${esc(g.key)}" data-status="${progress}" data-soon="${progress === 'Upcoming' && next(x) - Date.now() < 86400000}">
        <div class="card-head">
          <span class="tag">${esc(tagText)}</span>
          <span class="status ${progress}">${progress}</span>
        </div>
        ${timing.previews && x.cover ? '<img class="event-photo" referrerpolicy="no-referrer" src="' + esc(x.cover) + '" alt="">' : ''}<h3>${esc(x.name)}</h3>
        ${badges ? `<div>${badges}</div>` : ''}
        <small>${esc(scheduleLabel)} · ${esc(x.priority)} priority</small>
        ${clockHtml}
        ${x.notes ? `<p>${esc(x.notes)}</p>` : ''}
        <div class="row actions">
          <button onclick="edit('${x.id}')">${icon('edit')}Edit</button>
          <button onclick="complete('${x.id}')">${icon(x.done ? 'restore' : 'check')}${x.done ? 'Reopen' : 'Complete'}</button>
          <button class="danger" onclick="remove('${x.id}')">${icon('trash')}Delete</button>
        </div>
      </article>`
        }

        const first = g.items[0]
        const c = cat(first)
        const sName = c?.subs.find((s) => s.id === first.sub)?.name
        const title = first.meta?.entity || sName || c?.name || 'Reminders'
        const tagText = [c?.name || 'Uncategorized', `${g.items.length} items`].join(' · ')
        const nearest = g.items.find((x) => x.date && !x.done) || g.items.find((x) => x.date) || first
        const clockHtml = nearest.date
          ? `<div class="clock" data-id="${nearest.id}"></div><small>Next: ${esc(nearest.meta?.detail || nearest.meta?.chapter || nearest.name)} · ${timing.display(next(nearest))}</small>`
          : `<div class="clock-none">No due dates</div>`

        return `<article class="tile reminder" data-group="${esc(g.key)}">
      <span class="tag">${esc(tagText)}</span>
      <h3>${esc(title)}</h3>
      ${clockHtml}
      <div class="sub-list">
        ${g.items
          .map((x) => {
            const label = x.meta?.detail || x.meta?.chapter || x.name
            const scheduleLabel =
              x.repeat === 'Once'
                ? 'Once'
                : x.interval > 1
                  ? `Every ${x.interval} ${x.repeat === 'Weekly' ? 'weeks' : x.repeat === 'Daily' ? 'days' : x.repeat === 'Monthly' ? 'months' : 'years'}`
                  : x.repeat
            const dateStr = x.date ? timing.display(next(x)) : 'Anytime'
            return `<button type="button" class="sub-item" onclick="edit('${x.id}')" title="Click to edit, complete, or delete">
            <span class="sub-item-info">
              <b>${esc(label)}</b>
              <small>${esc(dateStr)} · ${esc(scheduleLabel)} · ${state(x)}</small>
            </span>
            <span class="sub-timer" data-id="${x.id}"></span>
          </button>`
          })
          .join('')}
      </div>
    </article>`
      })
      .join('') ||
    (data.items.length
      ? emptyView('search', 'No matching reminders.', 'Try another search or adjust your filters.')
      : emptyView('bell', 'No reminders here.', 'Create one to get started.'))
  tick()
  if (reduceMotion.matches) return
  Array.from($('cards').children).forEach((card, i) => {
    const before = previous.get(card.dataset.group)
    moveIntoPlace(card, before?.rect, Math.min(i, 5) * 42)
    if (before && before.status !== card.dataset.status) card.classList.add('status-changed')
  })
}

let nextExpiry = 0
function tick() {
  if (!$('cards')) return
  // Refresh the sort and badges only when a visible deadline has just passed.
  if (nextExpiry && nextExpiry <= Date.now()) {
    nextExpiry = 0
    cards()
    return
  }
  document.querySelectorAll('.clock').forEach((el) => {
    let x = data.items.find((x) => x.id === el.dataset.id)
    if (!x || !x.date) return
    let t = Math.max(0, Math.floor((next(x) - Date.now()) / 1000))
    el.innerHTML = x.done
      ? 'Completed'
      : [
          [Math.floor(t / 86400), 'Days'],
          [Math.floor(t / 3600) % 24, 'Hours'],
          [Math.floor(t / 60) % 60, 'Mins'],
          [t % 60, 'Secs'],
        ]
          .map(([v, n]) => `<div><b>${String(v).padStart(2, '0')}</b><small>${n}</small></div>`)
          .join('')
  })
  document.querySelectorAll('.sub-timer').forEach((el) => {
    let x = data.items.find((x) => x.id === el.dataset.id)
    if (!x) return
    if (x.done) {
      el.textContent = 'Completed'
      return
    }
    if (!x.date) {
      el.textContent = 'Anytime'
      return
    }
    let t = Math.max(0, Math.floor((next(x) - Date.now()) / 1000))
    const d = Math.floor(t / 86400),
      h = Math.floor(t / 3600) % 24,
      m = Math.floor(t / 60) % 60,
      s = t % 60
    el.textContent = `${String(d).padStart(2, '0')}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`
  })
}
setInterval(tick, 1000)

function detectScenario(catId) {
  const name = (catById(catId)?.name || '').toLowerCase()
  if (name.includes('manga')) return 'manga'
  if (name.includes('anime')) return 'anime'
  if (name.includes('game')) return 'games'
  if (name.includes('daily')) return 'daily'
  if (name.includes('movie')) return 'movies'
  return 'default'
}

function savedSuggestions(catId) {
  const seen = new Map()
  const add = (v) => {
    const t = (v || '').trim()
    if (t && !seen.has(t.toLowerCase())) seen.set(t.toLowerCase(), t)
  }
  ;(catById(catId)?.subs || []).forEach((s) => add(s.name))
  data.items.forEach((x) => {
    if (x.cat === catId && x.meta?.entity) add(x.meta.entity)
  })
  return [...seen.values()]
}

function gameEventTags(catId, gameName) {
  const c = catById(catId)
  const g = (gameName || '').trim().toLowerCase()
  const sub = c?.subs.find((s) => s.name.toLowerCase() === g)
  if (sub?.tags?.length) return sub.tags
  if (g === 'efootball') return ['50 coin reward', 'Updates', 'Selection Contract', 'Chance Deal']
  return ['Weekly Rewards', 'Season Pass', 'Updates', 'Event']
}

function selectEntityDropdown(sel, sc, catId) {
  const val = sel.value
  const inp = document.querySelector('#f [name=entity]')
  if (val === '__other__') {
    inp.type = 'text'
    inp.value = ''
    inp.focus()
  } else {
    inp.type = 'hidden'
    inp.value = val
    if (sc === 'games') updateGameChips(catId, val)
    if (sc === 'manga' || sc === 'anime') applySeriesPeriod(catId, val)
  }
}

function selectPriority(btn, val) {
  btn.parentElement.querySelectorAll('button').forEach((b) => b.classList.remove('active'))
  btn.classList.add('active')
  document.querySelector('#f [name=priority]').value = val
}

function selectGameChip(btn) {
  const box = $('game-chips')
  if (box) box.querySelectorAll('button').forEach((b) => b.classList.remove('active'))
  btn.classList.add('active')
  const inp = document.querySelector('#f [name=detail]')
  if (inp) inp.value = btn.textContent
}

function updateGameChips(catId, gameName) {
  const box = $('game-chips')
  const inp = document.querySelector('#f [name=detail]')
  if (!box || !inp) return
  const tags = gameEventTags(catId, gameName)
  if (!tags.includes(inp.value)) inp.value = tags[0] || ''
  box.innerHTML = tags
    .map(
      (t) =>
        `<button type="button" class="${inp.value === t ? 'active' : ''}" onclick="selectGameChip(this)">${esc(t)}</button>`,
    )
    .join('')
}

function applySeriesPeriod(catId, seriesName) {
  const c = catById(catId)
  const sub = c?.subs.find((s) => s.name.toLowerCase() === (seriesName || '').trim().toLowerCase())
  const sel = document.querySelector('#f [name=schedulePreset]')
  if (sub?.period && sel) {
    sel.value = sub.period
    toggleCustomSchedule(sub.period)
  }
}

function schedulePresetValue(repeat, interval) {
  const k = Math.max(1, +interval || 1)
  if (repeat === 'Once') return 'once'
  if (repeat === 'Weekly' && k === 1) return 'weekly'
  if (repeat === 'Weekly' && k === 2) return 'biweekly'
  if (repeat === 'Monthly' && k === 1) return 'monthly'
  return 'custom'
}

function formatDateInput(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  return y && m && d ? `${d}/${m}/${y}` : iso
}

function parseDateText(str) {
  const s = (str || '').trim()
  if (!s) return ''
  let y, m, d
  let match = s.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})$/)
  if (match) {
    d = +match[1]
    m = +match[2]
    y = +match[3]
  } else if ((match = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/))) {
    y = +match[1]
    m = +match[2]
    d = +match[3]
  } else return null
  const dt = new Date(y, m - 1, d)
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

function formatTimeDisplay(hhmm) {
  if (!hhmm || !hhmm.includes(':')) return ''
  let [h, m] = hhmm.split(':').map(Number)
  if (isNaN(h) || isNaN(m)) return hhmm
  const ap = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 || 12
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ap}`
}

function parseTimeText(str) {
  const s = (str || '').trim()
  if (!s) return ''
  const m = s.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i)
  if (!m) return null
  let h = +m[1],
    min = +(m[2] ?? 0),
    ap = (m[3] || '').toLowerCase()
  if (min < 0 || min > 59) return null
  if (ap) {
    if (h < 1 || h > 12) return null
    if (ap === 'pm' && h !== 12) h += 12
    if (ap === 'am' && h === 12) h = 0
  } else if (h < 0 || h > 23) return null
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`
}

function syncDateFromText(inp) {
  inp.setCustomValidity('')
  const box = inp.closest('.dt-field')
  const hidden = box?.querySelector('input[name="datePart"]')
  const parsed = parseDateText(inp.value)
  if (hidden) hidden.value = parsed || ''
}

function syncTimeFromText(inp) {
  inp.setCustomValidity('')
  const box = inp.closest('.dt-field')
  const hidden = box?.querySelector('input[name="timePart"]')
  const parsed = parseTimeText(inp.value)
  if (hidden) hidden.value = parsed || ''
}

function dateTimeFields(val, dateLabel, timeLabel, required) {
  const [datePart, timePart] = (val || '').split('T')
  const tVal = (timePart || '').slice(0, 5)
  const req = required ? 'required' : ''
  return `<div class="two-col">
    <label>${dateLabel}
      <div class="dt-field">
        <input name="dateText" type="text" inputmode="numeric" ${req} placeholder="DD/MM/YYYY" value="${esc(formatDateInput(datePart))}" oninput="syncDateFromText(this)">
        <input name="datePart" type="hidden" value="${esc(datePart || '')}" data-req="${required ? '1' : ''}">
        <button type="button" class="dt-icon-btn" onclick="openCal(this)" aria-label="Open calendar">${icon('calendar')}</button>
      </div>
    </label>
    <label>${timeLabel}
      <div class="dt-field">
        <input name="timeText" type="text" ${req} placeholder="HH:MM AM/PM" value="${esc(formatTimeDisplay(tVal))}" oninput="syncTimeFromText(this)">
        <input name="timePart" type="hidden" value="${esc(tVal)}" data-req="${required ? '1' : ''}">
        <button type="button" class="dt-icon-btn" onclick="openTime(this)" aria-label="Open clock">${icon('clock')}</button>
      </div>
    </label>
  </div>`
}

$('modal').addEventListener('close', () => {
  for (const pop of document.querySelectorAll('#modal [popover]')) document.body.appendChild(pop)
})
let _calTarget = null,
  _calView = null

function openCal(btn) {
  _calTarget = btn.closest('.dt-field')
  const inp = _calTarget?.querySelector('input[name="datePart"]')
  const val = inp?.value || ''
  const now = new Date(timing.now())
  if (val) {
    const [y, m] = val.split('-').map(Number)
    _calView = { y, m: m - 1 }
  } else {
    _calView = { y: now.getFullYear(), m: now.getMonth() }
  }
  drawCal()
  const pop = $('cal-popover')
  if ($('modal').open && pop.parentElement !== $('modal')) $('modal').appendChild(pop)
  if (pop.showPopover) pop.showPopover()
  else pop.hidden = false
  const r = _calTarget.getBoundingClientRect()
  const pw = pop.offsetWidth || 296
  const ph = pop.offsetHeight || 340
  const left = Math.max(12, Math.min(r.left, innerWidth - pw - 12))
  const top = r.bottom + 8 + ph > innerHeight - 12 ? Math.max(12, r.top - ph - 8) : r.bottom + 8
  pop.style.left = left + 'px'
  pop.style.top = top + 'px'
}

function closeCal() {
  const pop = $('cal-popover')
  if (pop.hidePopover) {
    try {
      pop.hidePopover()
    } catch {}
  } else pop.hidden = true
}

function shiftCalMonth(delta) {
  _calView.m += delta
  if (_calView.m < 0) {
    _calView.m = 11
    _calView.y--
  } else if (_calView.m > 11) {
    _calView.m = 0
    _calView.y++
  }
  drawCal()
}

function pickCalDate(iso) {
  if (!_calTarget) return
  const inp = _calTarget.querySelector('input[name="datePart"]')
  const txt = _calTarget.querySelector('input[name="dateText"]')
  if (inp) inp.value = iso
  if (txt) {
    txt.value = formatDateInput(iso)
    txt.setCustomValidity('')
  }
  closeCal()
}

function drawCal() {
  const { y, m } = _calView
  const pop = $('cal-popover')
  const inp = _calTarget?.querySelector('input[name="datePart"]')
  const selected = inp?.value || ''
  const now = new Date(timing.now())
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const monthLabel = new Date(y, m, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  const firstDow = (new Date(y, m, 1).getDay() + 6) % 7
  const daysInMonth = new Date(y, m + 1, 0).getDate()
  const prevDays = new Date(y, m, 0).getDate()
  const cells = []
  for (let i = firstDow - 1; i >= 0; i--) {
    const d = prevDays - i
    const pm = m === 0 ? 11 : m - 1,
      py = m === 0 ? y - 1 : y
    cells.push({
      d,
      iso: `${py}-${String(pm + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      out: true,
    })
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({
      d,
      iso: `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      out: false,
    })
  }
  while (cells.length < 42) {
    const d = cells.length - (firstDow + daysInMonth) + 1
    const nm = m === 11 ? 0 : m + 1,
      ny = m === 11 ? y + 1 : y
    cells.push({
      d,
      iso: `${ny}-${String(nm + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      out: true,
    })
  }
  pop.innerHTML = `
    <div class="cal-head">
      <b>${esc(monthLabel)}</b>
      <div class="cal-nav">
        <button type="button" onclick="shiftCalMonth(-1)" aria-label="Previous month">‹</button>
        <button type="button" onclick="shiftCalMonth(1)" aria-label="Next month">›</button>
      </div>
    </div>
    <div class="cal-wk">${['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((w) => `<span>${w}</span>`).join('')}</div>
    <div class="cal-grid">
      ${cells.map((c) => `<button type="button" class="cal-day${c.out ? ' is-out' : ''}${c.iso === todayIso ? ' is-today' : ''}${c.iso === selected ? ' is-sel' : ''}" onclick="pickCalDate('${c.iso}')">${c.d}</button>`).join('')}
    </div>
    <div class="cal-foot">
      <button type="button" onclick="pickCalDate('')">Clear</button>
      <button type="button" class="cal-today-btn" onclick="pickCalDate('${todayIso}')">Today</button>
    </div>`
}

let _timeTarget = null,
  _timeState = { h12: 9, min: 0, ap: 'AM', mode: 'hr' }

function openTime(btn) {
  _timeTarget = btn.closest('.dt-field')
  const inp = _timeTarget?.querySelector('input[name="timePart"]')
  const val = inp?.value || ''
  if (val && val.includes(':')) {
    const [h, m] = val.split(':').map(Number)
    _timeState = { h12: h % 12 || 12, min: m, ap: h >= 12 ? 'PM' : 'AM', mode: 'hr' }
  } else {
    const now = new Date(timing.now())
    const h = now.getHours()
    _timeState = { h12: h % 12 || 12, min: now.getMinutes(), ap: h >= 12 ? 'PM' : 'AM', mode: 'hr' }
  }
  drawTime()
  const pop = $('time-popover')
  if ($('modal').open && pop.parentElement !== $('modal')) $('modal').appendChild(pop)
  if (pop.showPopover) pop.showPopover()
  else pop.hidden = false
  const r = _timeTarget.getBoundingClientRect()
  const pw = pop.offsetWidth || 276
  const ph = pop.offsetHeight || 390
  const left = Math.max(12, Math.min(r.left, innerWidth - pw - 12))
  const top = r.bottom + 8 + ph > innerHeight - 12 ? Math.max(12, r.top - ph - 8) : r.bottom + 8
  pop.style.left = left + 'px'
  pop.style.top = top + 'px'
}

function closeTime() {
  const pop = $('time-popover')
  if (pop.hidePopover) {
    try {
      pop.hidePopover()
    } catch {}
  } else pop.hidden = true
}

function applyTimeState(redraw = true) {
  if (!_timeTarget) return
  let h24 = _timeState.h12 % 12
  if (_timeState.ap === 'PM') h24 += 12
  const hhmm = `${String(h24).padStart(2, '0')}:${String(_timeState.min).padStart(2, '0')}`
  const inp = _timeTarget.querySelector('input[name="timePart"]')
  const txt = _timeTarget.querySelector('input[name="timeText"]')
  if (inp) inp.value = hhmm
  if (txt) {
    txt.value = formatTimeDisplay(hhmm)
    txt.setCustomValidity('')
  }
  if (redraw) drawTime()
  else updateClockVisuals()
}

function updateClockVisuals() {
  const pop = $('time-popover')
  const isHr = _timeState.mode === 'hr'
  const deg = isHr ? (_timeState.h12 % 12) * 30 : _timeState.min * 6
  const hand = pop.querySelector('.clock-hand')
  if (hand) hand.style.transform = `rotate(${deg}deg)`
  const segs = pop.querySelectorAll('.clock-seg')
  if (segs[0]) segs[0].textContent = String(_timeState.h12).padStart(2, '0')
  if (segs[1]) segs[1].textContent = String(_timeState.min).padStart(2, '0')
  const curVal = isHr ? _timeState.h12 : _timeState.min
  pop.querySelectorAll('.clock-num').forEach((el) => {
    el.classList.toggle('is-sel', +el.dataset.val === curVal)
  })
}

function setTimePart(key, val) {
  _timeState[key] = val
  applyTimeState()
}

function setClockMode(mode) {
  _timeState.mode = mode
  drawTime()
}

function setTimeNow() {
  const now = new Date(timing.now())
  const h = now.getHours()
  _timeState = { ..._timeState, h12: h % 12 || 12, min: now.getMinutes(), ap: h >= 12 ? 'PM' : 'AM' }
  applyTimeState()
  closeTime()
}

function clearTime() {
  if (_timeTarget) {
    const inp = _timeTarget.querySelector('input[name="timePart"]')
    const txt = _timeTarget.querySelector('input[name="timeText"]')
    if (inp) inp.value = ''
    if (txt) {
      txt.value = ''
      txt.setCustomValidity('')
    }
  }
  closeTime()
}

function handleDialPointer(e, advance) {
  const dial = $('clock-dial')
  if (!dial) return
  const rect = dial.getBoundingClientRect()
  const cx = rect.left + rect.width / 2
  const cy = rect.top + rect.height / 2
  const angle = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI + 90
  const deg = (angle + 360) % 360
  if (_timeState.mode === 'hr') {
    const h = Math.round(deg / 30) % 12 || 12
    _timeState.h12 = h
    if (advance) _timeState.mode = 'min'
  } else {
    _timeState.min = Math.round(deg / 6) % 60
  }
  applyTimeState(advance)
}

function bindClockDial() {
  const dial = $('clock-dial')
  if (!dial) return
  let dragging = false
  dial.onpointerdown = (e) => {
    dragging = true
    dial.setPointerCapture?.(e.pointerId)
    handleDialPointer(e, false)
  }
  dial.onpointermove = (e) => {
    if (dragging) handleDialPointer(e, false)
  }
  dial.onpointerup = (e) => {
    if (!dragging) return
    dragging = false
    handleDialPointer(e, _timeState.mode === 'hr')
  }
}

function drawTime() {
  const pop = $('time-popover')
  const isHr = _timeState.mode === 'hr'
  const deg = isHr ? (_timeState.h12 % 12) * 30 : _timeState.min * 6
  const nums = isHr
    ? [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
    : [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]

  pop.innerHTML = `
    <div class="clock-bar">
      <div class="clock-readout">
        <button type="button" class="clock-seg${isHr ? ' is-act' : ''}" onclick="setClockMode('hr')">${String(_timeState.h12).padStart(2, '0')}</button>
        <span>:</span>
        <button type="button" class="clock-seg${!isHr ? ' is-act' : ''}" onclick="setClockMode('min')">${String(_timeState.min).padStart(2, '0')}</button>
      </div>
      <div class="clock-ap">
        <button type="button" class="${_timeState.ap === 'AM' ? 'is-act' : ''}" onclick="setTimePart('ap','AM')">AM</button>
        <button type="button" class="${_timeState.ap === 'PM' ? 'is-act' : ''}" onclick="setTimePart('ap','PM')">PM</button>
      </div>
    </div>
    <div id="clock-dial" class="clock-dial" role="application" aria-label="${isHr ? 'Select hour' : 'Select minute'}">
      <div class="clock-center"></div>
      <div class="clock-hand" style="transform:rotate(${deg}deg)"></div>
      ${nums
        .map((n, i) => {
          const rad = ((i * 30 - 90) * Math.PI) / 180
          const r = 84
          const x = 108 + r * Math.cos(rad)
          const y = 108 + r * Math.sin(rad)
          const active = isHr ? _timeState.h12 === n : _timeState.min === n
          const label = isHr ? String(n) : String(n).padStart(2, '0')
          return `<span class="clock-num${active ? ' is-sel' : ''}" data-val="${n}" style="left:${x}px;top:${y}px">${label}</span>`
        })
        .join('')}
    </div>
    <div class="cal-foot">
      <button type="button" onclick="clearTime()">Clear</button>
      <div class="row" style="gap:6px">
        <button type="button" class="cal-today-btn" onclick="setTimeNow()">Now</button>
        <button type="button" class="primary" style="padding:6px 12px;font-size:13px" onclick="closeTime()">Done</button>
      </div>
    </div>`
  bindClockDial()
}

function combineDateTime(fd) {
  const d = (fd.datePart || '').trim()
  const t = (fd.timePart || '').trim()
  if (!d) return ''
  return `${d}T${t || '00:00'}`
}

function priorityField(val) {
  return `<div>
    <small class="muted">Priority</small>
    <input type="hidden" name="priority" value="${esc(val)}">
    <div class="seg-pills" style="margin-top:6px">
      ${['Low', 'Medium', 'High'].map((p) => `<button type="button" class="${val === p ? 'active' : ''}" onclick="selectPriority(this,'${p}')">${p}</button>`).join('')}
    </div>
  </div>`
}

function renderScenarioFields(x, catId) {
  const sc = detectScenario(catId)
  const subs = catById(catId)?.subs || []
  const m = x.meta || {}
  const preset = schedulePresetValue(x.repeat, x.interval)
  const catField = `<label>Category
    <select name="cat" onchange="window._switchCat(this.value)">
      ${opts([['', 'General'], ...data.categories.map((c) => [c.id, c.name])], catId)}
    </select>
  </label>`

  if (sc === 'manga' || sc === 'anime') {
    const isManga = sc === 'manga'
    const suggestions = savedSuggestions(catId)
    const curEntity = m.entity || x.name || suggestions[0] || ''
    const isCustom =
      !suggestions.length ||
      (curEntity && !suggestions.some((s) => s.toLowerCase() === curEntity.toLowerCase()))
    return `
      <div class="two-col">
        ${catField}
        <label>Subcategory
          <select onchange="selectEntityDropdown(this,'${sc}','${catId}')">
            ${suggestions.map((s) => `<option value="${esc(s)}" ${!isCustom && curEntity.toLowerCase() === s.toLowerCase() ? 'selected' : ''}>${esc(s)}</option>`).join('')}
            <option value="__other__" ${isCustom ? 'selected' : ''}>＋ Other...</option>
          </select>
        </label>
      </div>
      <input name="entity" type="${isCustom ? 'text' : 'hidden'}" required placeholder="${isManga ? 'Enter manga name' : 'Enter anime name'}" value="${esc(curEntity)}" style="width:100%" oninput="applySeriesPeriod('${catId}', this.value)">
      <div class="two-col">
        <label>${isManga ? 'Chapter (optional)' : 'Episode / Season (optional)'}
          <input name="chapter" placeholder="${isManga ? 'e.g. Ch. 1135' : 'e.g. Ep 12'}" value="${esc(m.chapter || '')}">
        </label>
        <label>Issue time period
          <select name="schedulePreset" onchange="toggleCustomSchedule(this.value)">
            <option value="weekly" ${preset === 'weekly' ? 'selected' : ''}>Weekly (7 days)</option>
            <option value="biweekly" ${preset === 'biweekly' ? 'selected' : ''}>Bi-weekly (2 wks)</option>
            <option value="monthly" ${preset === 'monthly' ? 'selected' : ''}>Monthly</option>
            <option value="once" ${preset === 'once' ? 'selected' : ''}>One-time</option>
            <option value="custom" ${preset === 'custom' ? 'selected' : ''}>Custom...</option>
          </select>
        </label>
      </div>
      <div id="custom-sched" class="two-col" style="display:${preset === 'custom' ? 'grid' : 'none'}">
        <label>Repeat type
          <select name="repeat">${opts(
            ['Daily', 'Weekly', 'Monthly', 'Yearly'].map((s) => [s, s]),
            x.repeat === 'Once' ? 'Weekly' : x.repeat,
          )}</select>
        </label>
        <label>Every (periods)
          <input name="interval" type="number" min="1" max="365" value="${esc(x.interval || 1)}">
        </label>
      </div>
      ${dateTimeFields(x.date, `Next ${isManga ? 'chapter' : 'episode'} date`, 'Release time', true)}`
  }

  if (sc === 'games') {
    const suggestions = savedSuggestions(catId)
    const curGame = m.entity || suggestions[0] || ''
    const isCustom =
      !suggestions.length ||
      (curGame && !suggestions.some((s) => s.toLowerCase() === curGame.toLowerCase()))
    const initialTags = gameEventTags(catId, curGame)
    const currentDetail = m.detail || (!m.entity ? x.name : '') || initialTags[0] || ''
    return `
      <div class="two-col">
        ${catField}
        <label>Subcategory
          <select onchange="selectEntityDropdown(this,'games','${catId}')">
            ${suggestions.map((s) => `<option value="${esc(s)}" ${!isCustom && curGame.toLowerCase() === s.toLowerCase() ? 'selected' : ''}>${esc(s)}</option>`).join('')}
            <option value="__other__" ${isCustom ? 'selected' : ''}>＋ Other...</option>
          </select>
        </label>
      </div>
      <input name="entity" type="${isCustom ? 'text' : 'hidden'}" required placeholder="Enter game name" value="${esc(curGame)}" style="width:100%" oninput="updateGameChips('${catId}', this.value)">
      <div>
        <small class="muted">Reward / Event</small>
        <input type="hidden" name="detail" value="${esc(currentDetail)}">
        <div id="game-chips" class="cat-pills" style="margin-top:6px">
          ${initialTags.map((t) => `<button type="button" class="${currentDetail === t ? 'active' : ''}" onclick="selectGameChip(this)">${esc(t)}</button>`).join('')}
        </div>
      </div>
      ${dateTimeFields(x.date, 'Ending date', 'Ending time', true)}
      <div class="two-col repeat-priority">
        <label>Repeat
          <select name="repeat">${opts(
            ['Once', 'Daily', 'Weekly', 'Monthly'].map((s) => [s, s]),
            x.repeat,
          )}</select>
        </label>
        ${priorityField(x.priority)}
      </div>`
  }

  if (sc === 'daily') {
    return `
      <div class="two-col">
        ${catField}
        <label>Subcategory<select name="sub">${opts([['', 'General'], ...subs.map((s) => [s.id, s.name])], x.sub)}</select></label>
      </div>
      <label>What do you need to remember?
        <input name="name" required placeholder="e.g. Buy milk & bread from shop, Pay bill" value="${esc(x.name)}">
      </label>
      <label>Requested by / For (optional)
        <input name="forWho" placeholder="e.g. Mom, Family, Home" value="${esc(m.forWho || '')}">
      </label>
      ${dateTimeFields(x.date, 'Due date (optional)', 'Due time (optional)', false)}
      <div class="two-col">
        <label>Repeat<select name="repeat">${opts(
          ['Once', 'Daily', 'Weekly', 'Monthly', 'Yearly'].map((s) => [s, s]),
          x.repeat,
        )}</select></label>
        <label>Every (periods)<input name="interval" type="number" min="1" max="365" value="${esc(x.interval || 1)}"></label>
      </div>`
  }

  if (sc === 'movies') {
    const releaseTypes = ['OTT Release', 'Trailer Release', 'Theatre Release', 'Teaser / Promo']
    return `
      <div class="two-col">
        ${catField}
        <label>Release type
          <select name="detail">${opts(
            releaseTypes.map((t) => [t, t]),
            m.detail || 'OTT Release',
          )}</select>
        </label>
      </div>
      <div class="two-col">
        <label>Movie name
          <input name="entity" required placeholder="e.g. Interstellar, Pushpa 2" value="${esc(m.entity || x.name)}">
        </label>
        <label>Platform / Channel (optional)
          <input name="platform" placeholder="e.g. Netflix, Prime, YouTube" value="${esc(m.platform || '')}">
        </label>
      </div>
      ${dateTimeFields(x.date, 'Release date', 'Release time', true)}`
  }

  return `
    <div class="two-col">
      ${catField}
      <label>Subcategory<select name="sub">${opts([['', 'General'], ...subs.map((s) => [s.id, s.name])], x.sub)}</select></label>
    </div>
    <label>Event title<input name="name" value="${esc(x.name)}" placeholder="e.g. Birthday dinner"></label>
    ${dateTimeFields(x.date, 'Date', 'Time', true)}
    <div class="two-col">
      <label>Repeat<select name="repeat">${opts(
        ['Once', 'Daily', 'Weekly', 'Monthly', 'Yearly'].map((s) => [s, s]),
        x.repeat,
      )}</select></label>
      <label>Repeat every (periods)<input name="interval" type="number" min="1" max="365" required value="${esc(x.interval || 1)}"></label>
    </div>`
}

function toggleCustomSchedule(val) {
  const el = $('custom-sched')
  if (el) el.style.display = val === 'custom' ? 'grid' : 'none'
}

function edit(id, initialDay) {
  const existing = data.items.find((x) => x.id === id)
  let x = existing
    ? JSON.parse(JSON.stringify(existing))
    : {
        name: '',
        date: initialDay ? initialDay + 'T09:00' : '',
        repeat: 'Once',
        interval: 1,
        priority: 'Medium',
        notes: '',
        cat: filter ?? '',
        sub: '',
        meta: {},
      }

  function drawForm(selectedCat) {
    if ($('cal-popover')) document.body.appendChild($('cal-popover'))
    if ($('time-popover')) document.body.appendChild($('time-popover'))
    x.cat = selectedCat
    const sc = detectScenario(selectedCat)
    $('modal').innerHTML = `<form id="f">
      <div class="modal-head">
        <h2 id="modal-title">${id ? 'Edit' : 'New'} reminder</h2>
        <button type="button" class="icon-close" onclick="$('modal').close()" title="Close" aria-label="Close">×</button>
      </div>
      <div id="scenario-fields" class="fields">${renderScenarioFields(x, selectedCat)}</div>
      ${sc === 'games' ? '' : priorityField(x.priority)}
      <label>Notes<textarea name="notes" placeholder="${sc === 'daily' ? 'Shop list items, extra details...' : 'Any extra notes...'}">${esc(x.notes)}</textarea></label>
      <details><summary>Cover & reminder</summary>
      <label>Cover image URL<input name="cover" type="url" pattern="https://.+" value="${esc(x.cover)}"></label>
      <label>Notify me<select name="notify">${opts(
        [
          ['', 'Off'],
          ['0', 'At event time'],
          ['15', '15 minutes before'],
          ['60', '1 hour before'],
          ['1440', '1 day before'],
        ],
        x.notify,
      )}</select></label></details>
      <div class="modal-foot">
        <button class="primary">Save reminder</button>
        ${id ? `<button type="button" onclick="$('modal').close();complete('${id}')">${x.done ? 'Reopen' : 'Complete'}</button><button type="button" class="danger" onclick="$('modal').close();remove('${id}')">Delete</button>` : ''}
        <button type="button" onclick="$('modal').close()">Cancel</button>
      </div>
    </form>`

    $('f').onsubmit = (e) => {
      e.preventDefault()
      const dateTxt = e.target.elements.dateText
      const dateInp = e.target.elements.datePart
      if (dateTxt) {
        if (dateTxt.value.trim() && !parseDateText(dateTxt.value)) {
          dateTxt.setCustomValidity('Enter date as DD/MM/YYYY')
          dateTxt.reportValidity()
          return
        }
        if (dateInp?.dataset.req === '1' && !dateInp.value) {
          dateTxt.setCustomValidity('Please enter or select a date')
          dateTxt.reportValidity()
          return
        }
      }
      const timeTxt = e.target.elements.timeText
      const timeInp = e.target.elements.timePart
      if (timeTxt) {
        if (timeTxt.value.trim() && !parseTimeText(timeTxt.value)) {
          timeTxt.setCustomValidity('Enter time like 07:00 AM or 19:30')
          timeTxt.reportValidity()
          return
        }
        if (timeInp?.dataset.req === '1' && !timeInp.value) {
          timeTxt.setCustomValidity('Please enter or select a time')
          timeTxt.reportValidity()
          return
        }
      }
      const fd = Object.fromEntries(new FormData(e.target))
      const scenario = detectScenario(fd.cat)
      let y = {
        ...x,
        id: id || uid(),
        cat: fd.cat,
        sub: fd.sub || '',
        date: combineDateTime(fd),
        priority: fd.priority || 'Medium',
        cover: fd.cover,
        notify: fd.notify,
        notes: fd.notes || '',
        repeat: fd.repeat || 'Once',
        interval: Math.max(1, +fd.interval || 1),
        meta: { ...(x.meta || {}) },
      }

      if (scenario === 'manga' || scenario === 'anime') {
        const entity = (fd.entity || '').trim()
        const chapter = (fd.chapter || '').trim()
        y.meta = { entity, chapter }
        y.name = chapter ? `${entity} — ${chapter}` : entity
        if (fd.schedulePreset === 'weekly') {
          y.repeat = 'Weekly'
          y.interval = 1
        } else if (fd.schedulePreset === 'biweekly') {
          y.repeat = 'Weekly'
          y.interval = 2
        } else if (fd.schedulePreset === 'monthly') {
          y.repeat = 'Monthly'
          y.interval = 1
        } else if (fd.schedulePreset === 'once') {
          y.repeat = 'Once'
          y.interval = 1
        }
      } else if (scenario === 'games') {
        const entity = (fd.entity || '').trim()
        const detail = (fd.detail || '').trim()
        y.meta = { entity, detail }
        y.name = detail ? `${entity} — ${detail}` : entity
      } else if (scenario === 'daily') {
        y.name = (fd.name || '').trim()
        y.meta = { forWho: (fd.forWho || '').trim() }
      } else if (scenario === 'movies') {
        const entity = (fd.entity || '').trim()
        const detail = (fd.detail || '').trim()
        const platform = (fd.platform || '').trim()
        y.meta = { entity, detail, platform }
        y.name = detail ? `${entity} (${detail})` : entity
        y.repeat = 'Once'
        y.interval = 1
        // Auto-match subcategory if Theatre or OTT exists
        const subs = catById(fd.cat)?.subs || []
        const matchedSub = subs.find(
          (s) =>
            detail.toLowerCase().includes(s.name.toLowerCase()) ||
            s.name.toLowerCase().includes(detail.split(' ')[0].toLowerCase()),
        )
        if (matchedSub) y.sub = matchedSub.id
      } else {
        const cObj = catById(fd.cat)
        const sObj = cObj?.subs.find((s) => s.id === fd.sub)
        y.name = fd.name.trim() || (sObj ? `${cObj.name} — ${sObj.name}` : cObj?.name || 'General')
        y.meta = {}
      }

      if (y.date !== x.date || y.interval !== x.interval || y.repeat !== x.repeat) delete y.after
      if (id) data.items = data.items.map((a) => (a.id === id ? y : a))
      else data.items.push(y)
      $('modal').close()
      save()
    }
  }

  window._switchCat = (newCat) => {
    const f = $('f')
    if (f) {
      const fd = Object.fromEntries(new FormData(f))
      x.date = combineDateTime(fd) || x.date
      x.priority = fd.priority ?? x.priority
      x.cover = fd.cover
      x.notify = fd.notify
      x.notes = fd.notes ?? x.notes
      x.name = fd.name ?? fd.entity ?? x.name
    }
    x.sub = ''
    drawForm(newCat)
  }

  drawForm(x.cat)
  $('modal').showModal()
}

function complete(id) {
  let x = data.items.find((x) => x.id === id)
  if (!x.done) {
    ;(x.history ??= []).push(timing.now())
    if (x.repeat !== 'Once' && x.date) x.after = timing.advance(x)
    else x.done = true
  } else {
    x.done = false
    x.history?.pop()
  }
  save()
}

function remove(id) {
  data.trash.push(data.items.find((x) => x.id === id))
  data.items = data.items.filter((x) => x.id !== id)
  save()
}

function restore(id) {
  data.items.push(data.trash.find((x) => x.id === id))
  data.trash = data.trash.filter((x) => x.id !== id)
  save()
}

function purge(id) {
  if (confirm('Permanently delete?')) {
    data.trash = data.trash.filter((x) => x.id !== id)
    save()
  }
}

function category(id, sid) {
  let c = data.categories.find((c) => c.id === id),
    s = c?.subs.find((s) => s.id === sid)
  let name = prompt(sid ? 'Subcategory name' : 'Category name', sid ? s?.name || '' : c?.name || '')
  if (name === null || !name.trim()) return
  if (sid) {
    if (s) s.name = name
    else c.subs.push({ id: uid(), name })
  } else if (c) c.name = name
  else data.categories.push({ id: uid(), name, subs: [] })
  save()
}

function addPreset(catId) {
  const c = data.categories.find((c) => c.id === catId)
  if (!c) return
  const sc = detectScenario(catId)
  const label =
    sc === 'games'
      ? 'Game name (e.g. eFootball, UNO)'
      : sc === 'manga'
        ? 'Manga name (e.g. One Piece, Blue Lock)'
        : sc === 'anime'
          ? 'Anime name'
          : 'Option name'
  const name = prompt(label)
  if (!name || !name.trim()) return
  const item = { id: uid(), name: name.trim() }
  if (sc === 'games') {
    item.tags =
      name.trim().toLowerCase() === 'efootball'
        ? ['50 coin reward', 'Updates', 'Selection Contract', 'Chance Deal']
        : ['Weekly Rewards', 'Season Pass', 'Updates']
  } else if (sc === 'manga' || sc === 'anime') {
    item.period = 'weekly'
  }
  c.subs.push(item)
  save()
  if (sc === 'games' || sc === 'manga' || sc === 'anime') editPreset(catId, item.id)
}

function editPreset(catId, subId) {
  const c = data.categories.find((c) => c.id === catId)
  const s = c?.subs.find((s) => s.id === subId)
  if (!c || !s) return
  const sc = detectScenario(catId)

  if (sc === 'games') {
    if (!Array.isArray(s.tags)) {
      s.tags =
        s.name.toLowerCase() === 'efootball'
          ? ['50 coin reward', 'Updates', 'Selection Contract', 'Chance Deal']
          : ['Weekly Rewards', 'Season Pass', 'Updates']
    }
    const draw = () => {
      $('modal').innerHTML = `<form id="pf">
        <h2 id="modal-title">${esc(c.name)} — ${esc(s.name)}</h2>
        <label>Game name<input name="name" required value="${esc(s.name)}"></label>
        <div>
          <small class="muted">Reward / Event options (shown when adding a reminder)</small>
          <div class="row" style="margin:8px 0">
            ${s.tags.map((t, i) => `<button type="button" onclick="window._delTag(${i})" title="Click to remove">${esc(t)} ×</button>`).join('') || '<small class="muted">No options yet.</small>'}
          </div>
          <div class="row">
            <input id="new-tag" placeholder="e.g. 50 coin reward, Selection Contract" style="flex:1">
            <button type="button" onclick="window._addTag()">＋ Add</button>
          </div>
        </div>
        <div class="row" style="margin-top:8px">
          <button class="primary">Save</button>
          <button type="button" class="danger" onclick="if(confirm('Remove this preset?')){data.categories.find(x=>x.id==='${c.id}').subs=data.categories.find(x=>x.id==='${c.id}').subs.filter(x=>x.id!=='${s.id}');$('modal').close();save()}">Delete</button>
          <button type="button" onclick="$('modal').close()">Cancel</button>
        </div>
      </form>`
      $('pf').onsubmit = (e) => {
        e.preventDefault()
        s.name = $('pf').elements.name.value.trim() || s.name
        $('modal').close()
        save()
      }
    }
    window._addTag = () => {
      const inp = $('new-tag')
      const v = inp.value.trim()
      if (v && !s.tags.includes(v)) {
        s.tags.push(v)
        save()
        draw()
      }
    }
    window._delTag = (idx) => {
      s.tags.splice(idx, 1)
      save()
      draw()
    }
    draw()
    $('modal').showModal()
    return
  }

  if (sc === 'manga' || sc === 'anime') {
    if (!Array.isArray(s.tags)) {
      s.tags = sc === 'manga' ? ['New chapters', 'Reading list'] : ['New episodes', 'Upcoming seasons']
    }
    const draw = () => {
      $('modal').innerHTML = `<form id="pf">
        <h2 id="modal-title">${esc(c.name)} — ${esc(s.name)}</h2>
        <label>${sc === 'manga' ? 'Manga' : 'Anime'} name<input name="name" required value="${esc(s.name)}"></label>
        <label>Default issue time period
          <select name="period">
            <option value="weekly" ${s.period === 'weekly' ? 'selected' : ''}>Weekly (Every 7 days)</option>
            <option value="biweekly" ${s.period === 'biweekly' ? 'selected' : ''}>Bi-weekly (Every 2 weeks)</option>
            <option value="monthly" ${s.period === 'monthly' ? 'selected' : ''}>Monthly</option>
            <option value="once" ${s.period === 'once' ? 'selected' : ''}>One-time / Irregular</option>
          </select>
        </label>
        <div>
          <small class="muted">Options inside ${esc(s.name)}</small>
          <div class="row" style="margin:8px 0">
            ${s.tags.map((t, i) => `<button type="button" onclick="window._delTag(${i})" title="Click to remove">${esc(t)} ×</button>`).join('') || '<small class="muted">No options yet.</small>'}
          </div>
          <div class="row">
            <input id="new-tag" placeholder="${sc === 'manga' ? 'e.g. New chapters, Reading list' : 'e.g. New episodes, Upcoming seasons'}" style="flex:1">
            <button type="button" onclick="window._addTag()">＋ Add</button>
          </div>
        </div>
        <div class="row" style="margin-top:8px">
          <button class="primary">Save</button>
          <button type="button" class="danger" onclick="if(confirm('Remove this preset?')){data.categories.find(x=>x.id==='${c.id}').subs=data.categories.find(x=>x.id==='${c.id}').subs.filter(x=>x.id!=='${s.id}');$('modal').close();save()}">Delete</button>
          <button type="button" onclick="$('modal').close()">Cancel</button>
        </div>
      </form>`
      $('pf').onsubmit = (e) => {
        e.preventDefault()
        s.name = $('pf').elements.name.value.trim() || s.name
        s.period = $('pf').elements.period.value
        $('modal').close()
        save()
      }
    }
    window._addTag = () => {
      const v = $('new-tag').value.trim()
      if (v && !s.tags.includes(v)) {
        s.tags.push(v)
        save()
        draw()
      }
    }
    window._delTag = (idx) => {
      s.tags.splice(idx, 1)
      save()
      draw()
    }
    draw()
    $('modal').showModal()
    return
  }

  const name = prompt('Option name', s.name)
  if (name === null) return
  if (!name.trim()) {
    if (confirm(`Delete "${s.name}"?`)) {
      c.subs = c.subs.filter((x) => x.id !== s.id)
      save()
    }
    return
  }
  s.name = name.trim()
  save()
}

function removeSub(id, sid) {
  if (confirm('Delete subcategory? Reminders will be kept.')) {
    let c = data.categories.find((c) => c.id === id)
    c.subs = c.subs.filter((s) => s.id !== sid)
    save()
  }
}

function removeCategory(id) {
  if (confirm('Delete category? Reminders will be kept as uncategorized.')) {
    data.categories = data.categories.filter((c) => c.id !== id)
    save()
  }
}
