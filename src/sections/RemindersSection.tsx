import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ChevronDown, ChevronUp, Pencil } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { addMonthsClamped, fmtDateTime, nextYearlyOccurrence, relativeDue, toLocalInputValue } from '../lib/utils'
import type { Priority, Reminder } from '../types'
import { ConfirmModal, EmptyState, Field, Modal, inputCls, Spinner } from '../components/ui'
import { Button } from '../components/ui/button'
import { useToast } from '../components/Toast'

type Mode = 'relative' | 'exact' | 'yearly' | 'none'
type Unit = 'hours' | 'days' | 'weeks' | 'months'

const PRIORITY_ORDER: Record<Priority, number> = { high: 0, normal: 1, low: 2 }
const PRIORITY_PILL: Record<Priority, string | null> = {
  high: 'bg-danger/15 text-danger border-danger/40',
  normal: null,
  low: 'bg-panel text-muted border-border',
}
const MODE_LABEL: Record<Mode, string> = {
  relative: 'Relative Interval',
  exact: 'Exact Date / Time',
  yearly: 'Every Year',
  none: 'No Date',
}

export interface FiredAlert {
  id: string
  title: string
  targetAt: number
}

const INF = Number.MAX_SAFE_INTEGER

function displaySort(a: Reminder, b: Reminder): number {
  return (
    ((a.sort_order ?? INF) - (b.sort_order ?? INF)) ||
    PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
    ((a.target_at ?? INF) - (b.target_at ?? INF))
  )
}

export default function RemindersSection({ onAlert }: { onAlert: (a: FiredAlert | null) => void }) {
  const { push } = useToast()
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  // composer state
  const [editing, setEditing] = useState<Reminder | null>(null)
  const [title, setTitle] = useState('')
  const [mode, setMode] = useState<Mode>('relative')
  const [amount, setAmount] = useState(1)
  const [unit, setUnit] = useState<Unit>('days')
  const [exact, setExact] = useState(toLocalInputValue(Date.now() + 24 * 3600 * 1000))
  const [yearMonth, setYearMonth] = useState(1)
  const [yearDay, setYearDay] = useState(1)
  const [yearTime, setYearTime] = useState('09:00')
  const [priority, setPriority] = useState<Priority>('normal')
  const [description, setDescription] = useState('')

  const [perm, setPerm] = useState<NotificationPermission>('default')
  const [showHelp, setShowHelp] = useState(false)
  const [priorityTarget, setPriorityTarget] = useState<Reminder | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Reminder | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [moving, setMoving] = useState<string | null>(null)
  const [now, setNow] = useState(Date.now())
  const alertedRef = useRef<Set<string>>(new Set())
  const composerRef = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('reminders')
      .select('*')
      .order('target_at', { ascending: true, nullsFirst: false })
    if (error) {
      console.error('reminders load failed', error)
      push('Failed to load reminders', 'error')
    } else setReminders((data as Reminder[]) || [])
    setLoading(false)
  }, [push])

  useEffect(() => {
    load()
    const t = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(t)
  }, [load])

  useEffect(() => {
    if (!('Notification' in window)) return
    const update = () => setPerm(Notification.permission)
    update()
    const t = setInterval(update, 3000)
    return () => clearInterval(t)
  }, [])

  // compute target for preview / submit (null = no date)
  const computeTarget = (): number | null => {
    if (mode === 'none') return null
    if (mode === 'relative') {
      const base = new Date()
      const amt = Math.max(0, amount || 0)
      let d = new Date(base)
      if (unit === 'hours') d = new Date(base.getTime() + amt * 3600 * 1000)
      else if (unit === 'days') d = new Date(base.getTime() + amt * 86400 * 1000)
      else if (unit === 'weeks') d = new Date(base.getTime() + amt * 7 * 86400 * 1000)
      else d = addMonthsClamped(base, amt)
      return d.getTime()
    }
    if (mode === 'exact') {
      const t = new Date(exact).getTime()
      return Number.isNaN(t) ? null : t
    }
    const [h, m] = yearTime.split(':').map(Number)
    return nextYearlyOccurrence(yearMonth, yearDay, h || 0, m || 0)
  }

  const target = computeTarget()
  const targetInvalid =
    (mode === 'relative' || mode === 'exact') && (!target || target <= Date.now())

  const resetComposer = () => {
    setEditing(null)
    setTitle('')
    setMode('relative')
    setAmount(1)
    setUnit('days')
    setExact(toLocalInputValue(Date.now() + 24 * 3600 * 1000))
    setYearMonth(1)
    setYearDay(1)
    setYearTime('09:00')
    setPriority('normal')
    setDescription('')
  }

  const openEdit = (r: Reminder) => {
    setEditing(r)
    setTitle(r.title)
    setDescription(r.description || '')
    setPriority(r.priority)
    if (r.recurrence === 'yearly' && r.target_at != null) {
      setMode('yearly')
      const d = new Date(r.target_at)
      setYearMonth(d.getMonth() + 1)
      setYearDay(d.getDate())
      setYearTime(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`)
    } else if (r.target_at == null) {
      setMode('none')
    } else {
      setMode('exact')
      setExact(toLocalInputValue(r.target_at))
    }
    composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim() || targetInvalid) return
    setBusy(true)
    const payload = {
      title: title.trim().slice(0, 120),
      description: description.trim().slice(0, 2000) || null,
      target_at: target,
      recurrence: mode === 'yearly' ? ('yearly' as const) : ('none' as const),
      priority,
    }
    try {
      const { error } = editing
        ? await supabase.from('reminders').update(payload).eq('id', editing.id)
        : await supabase.from('reminders').insert(payload)
      if (error) throw error
      push(editing ? 'Reminder updated' : 'Reminder scheduled', 'success')
      resetComposer()
      await load()
    } catch (err) {
      console.error('reminder save failed', err)
      push(err instanceof Error ? err.message : 'Failed to save reminder', 'error')
    } finally {
      setBusy(false)
    }
  }

  const enableNotifications = async () => {
    if (!('Notification' in window)) {
      setShowHelp(true)
      return
    }
    const p = await Notification.requestPermission()
    setPerm(p)
    if (p === 'granted') push('Notifications enabled', 'success')
    else setShowHelp(true)
  }

  // poll for due reminders every 10s
  useEffect(() => {
    const check = async () => {
      const nowMs = Date.now()
      const due = reminders.filter((r) => r.target_at != null && r.target_at <= nowMs && !r.notified)
      if (due.length === 0) return
      const fresh = due.filter((r) => !alertedRef.current.has(r.id))
      if (fresh.length > 0) {
        fresh.forEach((r) => alertedRef.current.add(r.id))
        onAlert({ id: fresh[0].id, title: fresh[0].title, targetAt: fresh[0].target_at! })
        if (perm === 'granted') {
          fresh.forEach((r) => {
            try {
              new Notification('Reminder due', { body: r.title })
            } catch { /* ignore */ }
          })
        }
      }
      for (const r of due) {
        if (r.recurrence === 'yearly') {
          const d = new Date(r.target_at!)
          const next = nextYearlyOccurrence(d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes())
          await supabase.from('reminders').update({ target_at: next, notified: false }).eq('id', r.id)
        } else {
          await supabase.from('reminders').update({ notified: true }).eq('id', r.id)
        }
      }
      await load()
    }
    const t = setInterval(check, 10000)
    return () => clearInterval(t)
  }, [reminders, perm, load, onAlert])

  const setPriorityFor = async (r: Reminder, p: Priority) => {
    const { error } = await supabase.from('reminders').update({ priority: p }).eq('id', r.id)
    if (error) {
      console.error('priority update failed', error)
      push('Failed to update priority', 'error')
    } else {
      push('Priority updated', 'success')
      setReminders((rs) => rs.map((x) => (x.id === r.id ? { ...x, priority: p } : x)))
    }
    setPriorityTarget(null)
  }

  const move = async (group: Reminder[], id: string, dir: -1 | 1) => {
    if (moving) return
    const ordered = [...group].sort(displaySort)
    const i = ordered.findIndex((r) => r.id === id)
    const j = i + dir
    if (i < 0 || j < 0 || j >= ordered.length) return
    const next = [...ordered]
    ;[next[i], next[j]] = [next[j], next[i]]
    setMoving(id)
    try {
      // First reorder: backfill sort_order for items that don't have one.
      const updates = next.map((r, idx) => {
        const so = (idx + 1) * 10
        return r.sort_order === so
          ? null
          : supabase.from('reminders').update({ sort_order: so }).eq('id', r.id)
      })
      const results = await Promise.all(updates.filter(Boolean))
      const failed = results.find((r) => r?.error)
      if (failed?.error) throw failed.error
      await load()
    } catch (err) {
      console.error('reminder reorder failed', err)
      push('Failed to reorder', 'error')
    } finally {
      setMoving(null)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    const { error } = await supabase.from('reminders').delete().eq('id', deleteTarget.id)
    setDeleting(false)
    if (error) {
      console.error('reminder delete failed', error)
      push('Failed to delete', 'error')
    } else {
      push('Reminder deleted', 'success')
      setDeleteTarget(null)
      load()
    }
  }

  const sorted = useMemo(() => [...reminders].sort(displaySort), [reminders])
  const yearly = sorted.filter((r) => r.recurrence === 'yearly')
  const scheduled = sorted.filter((r) => r.recurrence !== 'yearly')

  const badge = (ts: number | null) => {
    if (ts == null) {
      return (
        <div className="w-14 shrink-0 rounded-[10px] bg-panel border border-border text-center py-2">
          <div className="text-lg leading-none text-faint">—</div>
          <div className="text-[10px] text-faint mt-1">No date</div>
        </div>
      )
    }
    const d = new Date(ts)
    return (
      <div className="w-14 shrink-0 rounded-[10px] bg-panel border border-border text-center py-2">
        <div className="text-lg font-bold leading-none">{d.getDate()}</div>
        <div className="text-[10px] uppercase tracking-wide text-accent mt-1">{d.toLocaleString(undefined, { month: 'short' })}</div>
        <div className="text-[10px] text-faint">{d.getFullYear()}</div>
      </div>
    )
  }

  const dueTag = (ts: number | null) => {
    if (ts == null) {
      return <span className="text-[11px] px-2 py-0.5 rounded-full border text-muted border-border bg-panel">No date</span>
    }
    const { text, tone } = relativeDue(ts, now)
    const cls =
      tone === 'overdue'
        ? 'text-danger border-danger/40 bg-danger/10'
        : tone === 'soon'
          ? 'text-warning border-warning/40 bg-warning/10'
          : 'text-muted border-border bg-panel'
    return <span className={`text-[11px] px-2 py-0.5 rounded-full border ${cls}`}>{text}</span>
  }

  const reminderCard = (r: Reminder, group: Reminder[], groupIdx: number) => {
    const tone = r.target_at != null ? relativeDue(r.target_at, now).tone : 'normal'
    const leftBorder =
      tone === 'overdue' ? 'border-l-danger' : tone === 'soon' ? 'border-l-warning' : 'border-l-primary'
    const pill = PRIORITY_PILL[r.priority]
    return (
      <div key={r.id} className={`bg-surface border border-border border-l-[3px] ${leftBorder} rounded-[14px] p-4 flex gap-4`}>
        <div className="flex flex-col gap-1 shrink-0">
          {badge(r.target_at)}
          <div className="flex flex-col items-center gap-0.5">
            <button
              onClick={() => move(group, r.id, -1)}
              disabled={moving === r.id || groupIdx === 0}
              className="text-faint hover:text-text disabled:opacity-30 transition-colors"
              title="Move up"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            <button
              onClick={() => move(group, r.id, 1)}
              disabled={moving === r.id || groupIdx === group.length - 1}
              className="text-faint hover:text-text disabled:opacity-30 transition-colors"
              title="Move down"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div
          className="flex-1 min-w-0 cursor-pointer"
          onClick={() => setPriorityTarget(r)}
          title="Click to change priority"
        >
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-sm truncate">{r.title}</span>
            {r.recurrence === 'yearly' && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-success/15 text-success border border-success/40">Every year</span>
            )}
            {pill && <span className={`text-[10px] px-2 py-0.5 rounded-full border ${pill}`}>{r.priority === 'high' ? 'High' : 'Low'}</span>}
          </div>
          <div className="text-xs text-muted mt-0.5">
            {r.target_at != null ? fmtDateTime(r.target_at) : 'No scheduled date'}
          </div>
          <div className="mt-1.5 flex items-center gap-2 flex-wrap">
            {dueTag(r.target_at)}
            {r.notified && r.recurrence !== 'yearly' && r.target_at != null && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-panel text-faint border border-border">Notified</span>
            )}
          </div>
          {r.description && <p className="text-xs text-muted mt-2 whitespace-pre-wrap">{r.description}</p>}
        </div>
        <div className="flex flex-col gap-1 shrink-0">
          <button onClick={() => openEdit(r)} className="text-faint hover:text-primary transition-colors px-1" title="Edit">
            <Pencil className="w-4 h-4" />
          </button>
          <button onClick={() => setDeleteTarget(r)} className="text-faint hover:text-danger transition-colors px-1" title="Delete">
            &times;
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Composer */}
      <div ref={composerRef} className="bg-surface border border-border rounded-[14px] p-5 h-fit scroll-mt-4">
        <div className="flex items-center gap-3 mb-4">
          <h2 className="font-semibold">{editing ? 'Edit Reminder' : 'New Reminder'}</h2>
          {editing && (
            <button onClick={resetComposer} className="text-xs text-primary hover:underline">
              Cancel edit
            </button>
          )}
        </div>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Title">
            <input
              className={inputCls}
              required
              maxLength={120}
              placeholder="e.g. Renew domain name"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </Field>

          <div className="flex bg-panel border border-border rounded-[10px] p-1">
            {(Object.keys(MODE_LABEL) as Mode[]).map((m) => (
              <button
                type="button"
                key={m}
                onClick={() => setMode(m)}
                className={`flex-1 py-1.5 rounded-[8px] text-xs font-medium transition-colors ${
                  mode === m ? 'bg-primary text-white' : 'text-muted hover:text-text'
                }`}
              >
                {MODE_LABEL[m]}
              </button>
            ))}
          </div>

          {mode === 'relative' && (
            <div className="flex gap-2">
              <div className="w-24">
                <Field label="Amount">
                  <input
                    type="number"
                    min={0}
                    className={inputCls}
                    value={amount}
                    onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))}
                  />
                </Field>
              </div>
              <div className="flex-1">
                <Field label="Unit">
                  <select className={inputCls} value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>
                    <option value="hours">Hours</option>
                    <option value="days">Days</option>
                    <option value="weeks">Weeks</option>
                    <option value="months">Months</option>
                  </select>
                </Field>
              </div>
            </div>
          )}

          {mode === 'exact' && (
            <Field label="Date & Time">
              <input type="datetime-local" className={inputCls} value={exact} min={toLocalInputValue(Date.now())} onChange={(e) => setExact(e.target.value)} />
            </Field>
          )}

          {mode === 'yearly' && (
            <div className="grid grid-cols-3 gap-2">
              <Field label="Month">
                <select className={inputCls} value={yearMonth} onChange={(e) => setYearMonth(Number(e.target.value))}>
                  {Array.from({ length: 12 }, (_, i) => (
                    <option key={i + 1} value={i + 1}>{new Date(2000, i, 1).toLocaleString(undefined, { month: 'long' })}</option>
                  ))}
                </select>
              </Field>
              <Field label="Day">
                <input type="number" min={1} max={31} className={inputCls} value={yearDay} onChange={(e) => setYearDay(Number(e.target.value))} />
              </Field>
              <Field label="Time">
                <input type="time" className={inputCls} value={yearTime} onChange={(e) => setYearTime(e.target.value)} />
              </Field>
            </div>
          )}

          {mode === 'none' && (
            <div className="bg-panel border border-border rounded-[10px] px-3 py-2 text-xs text-muted">
              This reminder has no scheduled date — it will stay in your list until you edit or delete it.
            </div>
          )}

          {target != null && mode !== 'none' && (
            <div className="bg-panel border border-border rounded-[10px] px-3 py-2 text-xs text-muted">
              {mode === 'yearly' ? 'Next occurrence: ' : 'Target: '}
              <span className="text-text font-medium">{fmtDateTime(target)}</span>
            </div>
          )}

          <Field label="Priority">
            <select className={inputCls} value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
            </select>
          </Field>

          <Field label="Description (optional)">
            <textarea className={inputCls} rows={3} maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>

          <div className="flex gap-2 pt-1">
            <Button
              type="submit"
              disabled={busy || !title.trim() || targetInvalid}
              className="flex-1"
            >
              {busy ? <Spinner /> : editing ? 'Save Changes' : 'Schedule Reminder'}
            </Button>
            {perm !== 'granted' && (
              <Button type="button" variant="accent" onClick={enableNotifications}>
                Enable Notifications
              </Button>
            )}
          </div>
        </form>
      </div>

      {/* Active plans */}
      <div className="bg-surface border border-border rounded-[14px] p-5 min-h-[300px]">
        <h2 className="font-semibold mb-4">Active Plans</h2>
        {loading ? (
          <div className="flex justify-center py-10"><Spinner /></div>
        ) : reminders.length === 0 ? (
          <EmptyState text="No reminders yet. Schedule your first one on the left." />
        ) : (
          <div className="space-y-5">
            {yearly.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">Every Year ({yearly.length})</div>
                <div className="space-y-3">{yearly.map((r, i) => reminderCard(r, yearly, i))}</div>
              </div>
            )}
            {scheduled.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">Scheduled ({scheduled.length})</div>
                <div className="space-y-3">{scheduled.map((r, i) => reminderCard(r, scheduled, i))}</div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Priority modal */}
      <Modal open={!!priorityTarget} onClose={() => setPriorityTarget(null)} title="Set Priority">
        <p className="text-sm text-muted mb-4 truncate">{priorityTarget?.title}</p>
        <div className="space-y-2">
          {(['high', 'normal', 'low'] as Priority[]).map((p) => (
            <button
              key={p}
              onClick={() => priorityTarget && setPriorityFor(priorityTarget, p)}
              className={`w-full text-left px-4 py-2.5 rounded-[10px] border text-sm capitalize transition-colors ${
                priorityTarget?.priority === p
                  ? 'bg-primary/15 border-primary/50 text-text'
                  : 'bg-panel border-border text-muted hover:border-border-strong hover:text-text'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </Modal>

      <ConfirmModal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        busy={deleting}
        title="Delete Reminder"
        message={`Delete "${deleteTarget?.title}"? This cannot be undone.`}
      />

      {/* Notification help modal */}
      <Modal open={showHelp} onClose={() => setShowHelp(false)} title="Enable Notifications">
        <p className="text-sm text-muted mb-4">
          {perm === 'denied'
            ? 'Notifications are blocked for this site. To unblock them:'
            : 'To receive native desktop notifications:'}
        </p>
        <ol className="text-sm text-muted space-y-2 list-decimal list-inside mb-5">
          <li>Click the lock / tune icon in your browser's address bar.</li>
          <li>Find "Notifications" and set it to "Allow".</li>
          <li>Reload the page and click "Enable Notifications" again.</li>
        </ol>
        <div className="flex justify-end">
          <button
            onClick={async () => {
              setShowHelp(false)
              const p = await Notification.requestPermission?.().catch(() => 'denied' as NotificationPermission)
              if (p) setPerm(p)
            }}
            className="px-4 py-2 rounded-[10px] bg-primary hover:bg-primary-hover text-white text-sm font-medium transition-colors"
          >
            Try Again
          </button>
        </div>
      </Modal>
    </div>
  )
}
