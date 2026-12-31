import { z } from 'zod'
import { DateTime as DT } from 'luxon'

const id = z.string().regex(/^[a-zA-Z0-9_-]+$/)
const str = z.string().default('')
const day = z.iso.date()
const date = z
  .string()
  .regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d/)
  .refine((v) => DT.fromISO(v).isValid)
const url = z
  .url({ protocol: /^https?$/ })
  .or(z.literal(''))
  .default('')
const title = z.string().trim().min(1, 'Enter a title')
export const repeats = ['Once', 'Daily', 'Weekly', 'Monthly', 'Yearly'] as const
const schedule = {
  repeat: z.enum(repeats),
  interval: z.coerce.number().int().min(1).max(365).default(1),
  priority: str,
  notify: str,
}
const category = z.object({
  id,
  name: title,
  subs: z.array(z.object({ id, name: title, period: str, tags: z.array(z.string()).optional() })),
})
const event = z.object({
  id,
  name: title,
  cat: id.or(z.literal('')).default(''),
  sub: str,
  notes: str,
  date: date.or(z.literal('')).default(''),
  ...schedule,
  meta: z.record(z.string(), z.string()).default({}),
  done: z.boolean().optional(),
  cover: url,
  history: z.array(date).default([]),
  after: date.optional(),
})
const common = { id, title, category: str, sub: str, notes: str }
const task = z.object({
  ...common,
  ...schedule,
  start: day,
  time: str,
  reminder: str,
  archived: day.optional(),
  log: z.record(day, z.enum(['Completed', 'Skipped', 'Missed', 'Pending'])).default({}),
})
const transaction = z.object({
  ...common,
  date,
  amount: z.coerce.number().positive().max(1e12),
  type: z.enum(['Income', 'Expense']),
  method: title,
})
const resource = {
  ...common,
  url,
  tags: str,
  created: date,
  updated: date,
  status: title,
  completed: date.optional(),
}
const file = z.object({ name: title, data: z.string().regex(/^data:[\w.+/-]*;base64,[a-zA-Z0-9+/=]*$/) })
const knowledge = z.object({
  ...resource,
  description: str,
  repository: title,
  folder: str,
  rating: z.coerce.number().int().min(0).max(5),
  fields: z.record(z.string(), z.string()),
  files: z.array(file),
})
const link = z.object({
  ...resource,
  url: z.url({ protocol: /^https?$/ }),
  platform: title,
  thumbnail: url,
  favourite: z.boolean(),
  views: z.array(date),
})
export const widgets = [
  'Daily progress',
  'Upcoming events',
  'Finances',
  'Activity streaks',
  'Knowledge',
  'Saved content',
] as const
export type Widget = (typeof widgets)[number]
export const groups = ['tasks', 'transactions', 'knowledge', 'links'] as const
export type Group = (typeof groups)[number]
export const options = {
  tasks: ['Personal', 'Work', 'Health', 'Learning'],
  transactions: ['Food', 'Travel', 'Shopping', 'Bills', 'Salary', 'Health', 'Other'],
  knowledge: ['AI', 'Development', 'Research', 'Career'],
  links: [
    'AI',
    'IT and Software',
    'Games',
    'Anime and Manga',
    'Jobs and Careers',
    'English Speaking',
    'Education',
    'Technology',
    'Comedy',
    'Entertainment',
    'Personal Development',
  ],
}
export const repos = [
  'AI Tools',
  'AI Models',
  'AI Agents',
  'Programming Languages',
  'Frameworks and Libraries',
  'Software Development',
  'Project Ideas',
  'Learning Resources',
  'Career Opportunities',
  'Personal Research',
]
const prefs = z.object({
  name: title,
  zone: z.string().refine((v) => DT.now().setZone(v).isValid),
  currency: z.string().regex(/^[A-Z]{3}$/),
  theme: z.enum(['System', 'Light', 'Dark']),
  format: z.enum(['dd MMM yyyy', 'MM/dd/yyyy', 'yyyy-MM-dd']),
  alerts: z.boolean(),
  previews: z.boolean(),
  order: z
    .array(z.enum(widgets))
    .length(widgets.length)
    .refine((a) => new Set(a).size === a.length),
  hidden: z.array(z.enum(widgets)),
})
const unique = <T extends z.ZodType<{ id: string }>>(s: T) =>
  z.array(s).refine((a) => new Set(a.map((x) => x.id)).size === a.length)
export const schema = z.object({
  categories: unique(category),
  items: unique(event),
  trash: unique(event),
  tasks: unique(task),
  transactions: unique(transaction),
  knowledge: unique(knowledge),
  links: unique(link),
  prefs,
  notes: z.record(day, z.string()),
  labels: z.array(z.object({ group: z.enum(groups), name: title, sub: str })),
  folders: z.array(z.object({ name: title, folder: str })),
})
export type Data = z.infer<typeof schema>
export type Task = z.infer<typeof task>
export type EventItem = z.infer<typeof event>
export type Tx = z.infer<typeof transaction>
export type Entry = z.infer<typeof knowledge>
export type Link = z.infer<typeof link>
export type RecordItem = Task | Tx | Entry | Link
export type Prefs = Data['prefs']
export type Events = Pick<Data, 'items' | 'categories' | 'trash'>
export const uid = () => crypto.randomUUID()
export function fresh(categories: unknown, name = 'Sooraj'): Data {
  return schema.parse({
    categories,
    items: [],
    trash: [],
    tasks: [],
    transactions: [],
    knowledge: [],
    links: [],
    notes: {},
    labels: groups.flatMap((group) => options[group].map((name) => ({ group, name }))),
    folders: repos.map((name) => ({ name })),
    prefs: {
      name,
      zone: DT.local().zoneName,
      currency: 'INR',
      theme: 'System',
      format: 'dd MMM yyyy',
      alerts: false,
      previews: true,
      order: widgets,
      hidden: [],
    },
  })
}
export function restore(raw: unknown, defaults: Data): Data {
  const old = z
    .object({ items: z.array(event), trash: z.array(event), categories: z.array(category) })
    .parse(raw)
  if (raw && typeof raw === 'object' && 'prefs' in raw) return schema.parse(raw)
  const categories = [...old.categories]
  for (const c of defaults.categories.slice(7))
    if (!categories.some((v) => v.id === c.id || v.name === c.name)) categories.push(c)
  return schema.parse({ ...defaults, ...old, categories })
}
export function merge(a: Data, b: Data) {
  const result = structuredClone(a)
  const events = new Set([...a.items, ...a.trash].map((x) => x.id))
  // Default categories have stable IDs, but older preset IDs were generated per browser.
  const incoming = structuredClone(b)
  for (const cat of incoming.categories) {
    const target = result.categories.find((x) => x.id === cat.id)
    if (!target) {
      result.categories.push(cat)
      continue
    }
    for (const sub of cat.subs) {
      const existing = target.subs.find((x) => x.id === sub.id || x.name === sub.name)
      if (!existing) target.subs.push(sub)
      else {
        if (sub.tags) existing.tags = Array.from(new Set([...(existing.tags || []), ...sub.tags]))
        for (const r of [...incoming.items, ...incoming.trash])
          if (r.cat === cat.id && r.sub === sub.id) r.sub = existing.id
      }
    }
  }
  for (const k of [...groups, 'items', 'trash'] as const) {
    const ids = k === 'items' || k === 'trash' ? events : new Set(a[k].map((x) => x.id))
    for (const x of incoming[k])
      if (!ids.has(x.id)) {
        ;(result[k] as { id: string }[]).push(x)
        ids.add(x.id)
      }
  }
  for (const k of ['labels', 'folders'] as const)
    for (const row of b[k])
      if (!a[k].some((x) => JSON.stringify(x) === JSON.stringify(row))) (result[k] as object[]).push(row)
  result.notes = { ...b.notes, ...a.notes }
  return schema.parse(result)
}
export function youtube(raw: string) {
  try {
    const u = new URL(raw),
      host = u.hostname.replace(/^(www\.|m\.)/, '')
    const v =
      host === 'youtu.be'
        ? u.pathname.slice(1)
        : host === 'youtube.com'
          ? u.searchParams.get('v') || u.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1]
          : ''
    return v && /^[\w-]{11}$/.test(v) ? v : ''
  } catch {
    return ''
  }
}
