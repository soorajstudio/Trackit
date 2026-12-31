import type { Data, Tx } from './model'
export function download(content: string, type: string, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([content], { type }))
  a.download = 'Trackit-' + new Date().toISOString().slice(0, 19).replace(/:/g, '-') + '-' + name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}
export const backup = (d: Data) =>
  download(JSON.stringify(d, null, 2), 'application/json', 'backup.json')
export function csv(rows: unknown[][]) {
  const cell = (v: unknown) => {
    let text = String(v ?? '')
    if (/^\s*[=+@-]/.test(text)) text = "'" + text
    return '"' + text.replace(/"/g, '""') + '"'
  }
  return '\ufeff' + rows.map((row) => row.map(cell).join(',')).join('\r\n')
}
export function financeReport(t: Tx[], currency: string) {
  return [
    ['Title', 'Type', 'Amount', 'Currency', 'Date', 'Method', 'Category', 'Subcategory', 'Notes'],
    ...t.map((x) => [x.title, x.type, x.amount, currency, x.date, x.method, x.category, x.sub, x.notes]),
  ]
}
export function report(d: Data) {
  return [
    ['Section', 'Title', 'Date', 'Status or type', 'Amount', 'Category', 'Notes', 'URL'],
    ...d.tasks.flatMap((t) => [
      ['Tasks', t.title, t.start, t.repeat, '', t.category, t.notes],
      ...Object.entries(t.log).map(([day, s]) => ['Task history', t.title, day, s]),
    ]),
    ...Object.entries(d.notes).map(([day, n]) => ['Daily notes', '', day, '', '', '', n]),
    ...d.transactions.map((t) => [
      'Finance',
      t.title,
      t.date,
      t.type,
      t.amount + ' ' + d.prefs.currency,
      t.category,
      t.notes,
    ]),
    ...[...d.items, ...d.trash].map((t) => [
      'Events',
      t.name,
      t.date,
      d.trash.includes(t) ? 'Deleted' : t.done ? 'Completed' : t.repeat,
      '',
      d.categories.find((c) => c.id === t.cat)?.name,
      t.notes,
    ]),
    ...d.knowledge.map((x) => [
      'Knowledge',
      x.title,
      x.created,
      x.status,
      '',
      x.category,
      x.notes,
      x.url,
    ]),
    ...d.links.map((x) => ['Saved', x.title, x.created, x.status, '', x.category, x.notes, x.url]),
  ]
}
export function printReport(rows: unknown[][]) {
  const el = document.createElement('section')
  el.id = 'print'
  const title = document.createElement('h1')
  title.textContent = 'Trackit · ' + new Date().toLocaleDateString()
  el.append(title)
  const table = document.createElement('table')
  for (const row of rows) {
    const tr = table.insertRow()
    for (const v of row) tr.insertCell().textContent = String(v ?? '')
  }
  el.append(table)
  document.body.append(el)
  window.print()
  el.remove()
}
