import { useState, useEffect, useRef, useCallback } from 'react'
import { get, update } from 'idb-keyval'
import { createClient } from '@supabase/supabase-js'
import { fresh, restore, schema, type Data, type Events } from './model'
import type { eventClock } from './time'
declare global {
  interface Window {
    eventsUI: {
      initializeEvents: (
        events: Events,
        commit: (e: Events) => void,
        clock: ReturnType<typeof eventClock>,
        tab: string,
      ) => void
      defaults: Events['categories']
      edit: (id?: string, day?: string) => void
      category: () => void
    }
  }
}
const env = import.meta.env
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY
export const cloud =
  env.VITE_SUPABASE_URL && key?.startsWith('sb_publishable_')
    ? createClient(env.VITE_SUPABASE_URL, key, { auth: { storageKey: 'trackit.auth' } })
    : null
const localKey = 'trackit.local.v2'
type LocalCopy = { revision: number; workspace: Data }
function localCopy(raw: Data | LocalCopy): LocalCopy {
  return 'workspace' in raw
    ? { revision: raw.revision, workspace: schema.parse(raw.workspace) }
    : { revision: 0, workspace: schema.parse(raw) }
}
async function loadLocal() {
  const existing = await get(localKey)
  if (existing) return localCopy(existing)
  const base = fresh(window.eventsUI.defaults)
  const old = localStorage.getItem('remember.v1')
  const workspace = old ? restore(JSON.parse(old), base) : base
  await update<Data | LocalCopy>(localKey, (prior) => prior || { workspace, revision: 0 })
  return localCopy((await get<Data | LocalCopy>(localKey))!)
}
export async function readLocal() {
  return (await loadLocal()).workspace
}
export type Account = { id: string; email: string } | null
export function useAccount() {
  const [account, change] = useState<Account | undefined>(cloud ? undefined : null)
  useEffect(() => {
    if (!cloud) return
    const { data } = cloud.auth.onAuthStateChange((_, session) => {
      const user = session?.user
      change((prior) =>
        user ? (prior?.id === user.id ? prior : { email: user.email || '', id: user.id }) : null,
      )
    })
    return () => data.subscription.unsubscribe()
  }, [])
  return account
}
export type Change = (mutate: (data: Data) => void) => void
export function useStore(account: Account) {
  const [data, show] = useState<Data>()
  const [status, report] = useState('')
  const [error, fail] = useState('')
  const current = useRef<Data | undefined>(undefined)
  const revision = useRef(0),
    dirty = useRef(false),
    running = useRef(false),
    active = useRef(true)
  const conflict = useRef(false)
  const sync = useCallback(
    async function run() {
      if (!active.current || running.current || conflict.current) return
      running.current = true
      try {
        if (!account) {
          if (!dirty.current) {
            const doc = await loadLocal()
            if (!dirty.current && (!current.current || doc.revision > revision.current)) {
              revision.current = doc.revision
              show((current.current = doc.workspace))
            }
          }
        } else if (!dirty.current) {
          const { data: doc, error } = await cloud!.rpc('trackit_read')
          if (error) throw error
          if (!dirty.current && (!current.current || doc?.revision > revision.current)) {
            const incoming = doc
              ? schema.parse(doc.workspace)
              : fresh(window.eventsUI.defaults, account.email.split('@')[0] || 'You')
            revision.current = doc?.revision || 0
            show((current.current = incoming))
          }
        }
        while (dirty.current && active.current) {
          const snapshot = current.current!
          report('Saving…')
          if (account) {
            const { data: rev, error } = await cloud!.rpc('trackit_save', {
              expected: revision.current,
              workspace: snapshot,
            })
            if (error) {
              conflict.current = error.message.includes('trackit_conflict')
              throw error
            }
            revision.current = rev
          } else {
            await update<Data | LocalCopy>(localKey, (prior) => {
              const rev = prior && 'revision' in prior ? prior.revision : 0
              if (rev !== revision.current) {
                conflict.current = true
                throw Error('trackit_conflict')
              }
              return { revision: rev + 1, workspace: snapshot }
            })
            revision.current++
          }
          dirty.current = snapshot !== current.current
        }
        fail('')
        report(account ? 'Synced' : 'Local workspace')
      } catch (e) {
        fail(
          conflict.current
            ? 'Another device saved changes. Download your edits first, then reload and merge your backup.'
            : (dirty.current
                ? 'Changes are unsaved. Keep this page open. '
                : 'Could not refresh workspace. ') +
                (e instanceof Error ? e.message : (e as { message: string }).message),
        )
        report('Check storage')
      } finally {
        running.current = false
      }
    },
    [account],
  )
  useEffect(() => {
    active.current = true
    sync()
    function warn(e: BeforeUnloadEvent) {
      if (dirty.current) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    const timer = account
      ? setInterval(() => {
          if (!document.hidden) sync()
        }, 30000)
      : undefined
    window.addEventListener('online', sync)
    window.addEventListener('focus', sync)
    window.addEventListener('beforeunload', warn)
    return () => {
      active.current = false
      clearInterval(timer)
      window.removeEventListener('online', sync)
      window.removeEventListener('focus', sync)
      window.removeEventListener('beforeunload', warn)
    }
  }, [sync, account])
  const change = useCallback<Change>(
    (mutate) => {
      const draft = structuredClone(current.current!)
      mutate(draft)
      const parsed = schema.safeParse(draft)
      if (!parsed.success)
        throw Error(
          'Check ' + parsed.error.issues[0].path.join(' · ') + '. ' + parsed.error.issues[0].message,
        )
      show((current.current = parsed.data))
      dirty.current = true
      sync()
    },
    [sync],
  )
  return { data, change, status, error, sync, dirty, conflict }
}
