import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import type { Debt } from '../types'
import { ConfirmModal, EmptyState, Field, Modal, inputCls } from '../components/ui'
import { Button } from '../components/ui/button'
import { Badge } from '../components/ui/badge'
import { useToast } from '../components/Toast'

interface DebtForm {
  title: string
  amount: string
  duration_value: string
  duration_unit: 'months' | 'years' | ''
}

const emptyForm: DebtForm = { title: '', amount: '', duration_value: '', duration_unit: '' }

function fmtAmount(n: number | null): string | null {
  if (n == null) return null
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, '')
}

// What the +/- controls adjust: duration if set, otherwise balance.
function adjustTarget(d: Debt): 'duration' | 'amount' | null {
  if (d.duration_value != null && d.duration_unit) return 'duration'
  if (d.amount != null) return 'amount'
  return null
}

export default function DebtsSection() {
  const { push } = useToast()
  const [debts, setDebts] = useState<Debt[]>([])
  const [loading, setLoading] = useState(true)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Debt | null>(null)
  const [form, setForm] = useState<DebtForm>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Debt | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [toggling, setToggling] = useState<string | null>(null)
  const [adjusting, setAdjusting] = useState<string | null>(null)

  const load = async () => {
    const { data, error } = await supabase.from('debts').select('*').order('created_at', { ascending: true })
    if (error) {
      console.error('debts load failed', error)
      push('Failed to load debts', 'error')
    } else setDebts((data as Debt[]) || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const left = debts.filter((d) => !d.done).length

  const toggle = async (d: Debt) => {
    setToggling(d.id)
    setDebts((ds) => ds.map((x) => (x.id === d.id ? { ...x, done: !x.done } : x)))
    const { error } = await supabase.from('debts').update({ done: !d.done }).eq('id', d.id)
    setToggling(null)
    if (error) {
      console.error('debts toggle failed', error)
      push('Failed to update', 'error')
      setDebts((ds) => ds.map((x) => (x.id === d.id ? { ...x, done: d.done } : x)))
    }
  }

  const adjust = async (d: Debt, delta: number) => {
    const kind = adjustTarget(d)
    if (!kind || adjusting) return
    const current = kind === 'duration' ? Number(d.duration_value) : Number(d.amount)
    const next = Math.max(0, current + delta)
    const patch = kind === 'duration' ? { duration_value: next } : { amount: next }
    const prev = debts
    setAdjusting(d.id)
    setDebts((ds) => ds.map((x) => (x.id === d.id ? { ...x, ...(kind === 'duration' ? { duration_value: next } : { amount: next }) } : x)))
    const { error } = await supabase.from('debts').update(patch).eq('id', d.id)
    setAdjusting(null)
    if (error) {
      console.error('debts adjust failed', error)
      push('Failed to update', 'error')
      setDebts(prev)
    }
  }

  const openNew = () => { setEditing(null); setForm(emptyForm); setFormOpen(true) }
  const openEdit = (d: Debt) => {
    setEditing(d)
    setForm({
      title: d.title,
      amount: d.amount != null ? String(d.amount) : '',
      duration_value: d.duration_value != null ? String(d.duration_value) : '',
      duration_unit: d.duration_unit || '',
    })
    setFormOpen(true)
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.title.trim()) return
    setSaving(true)
    const amountNum = form.amount.trim() === '' ? null : Number(form.amount)
    const durNum = form.duration_value.trim() === '' ? null : Number(form.duration_value)
    if ((amountNum != null && (isNaN(amountNum) || amountNum < 0)) || (durNum != null && (isNaN(durNum) || durNum < 0))) {
      setSaving(false)
      push('Amounts must be non-negative numbers', 'error')
      return
    }
    const payload = {
      title: form.title.trim().slice(0, 200),
      amount: amountNum,
      duration_value: durNum,
      duration_unit: durNum != null ? (form.duration_unit || 'months') : null,
    }
    const { error } = editing
      ? await supabase.from('debts').update(payload).eq('id', editing.id)
      : await supabase.from('debts').insert(payload)
    setSaving(false)
    if (error) {
      console.error('debts save failed', error)
      push(error.message || 'Failed to save debt', 'error')
    } else {
      push(editing ? 'Debt updated' : 'Debt added', 'success')
      setFormOpen(false)
      load()
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    const { error } = await supabase.from('debts').delete().eq('id', deleteTarget.id)
    setDeleting(false)
    if (error) {
      console.error('debts delete failed', error)
      push('Failed to delete', 'error')
    } else {
      push('Debt deleted', 'success')
      setDeleteTarget(null)
      load()
    }
  }

  const metricBadge = (d: Debt) => {
    if (d.duration_value != null && d.duration_unit) {
      return <Badge variant="accent">{fmtAmount(d.duration_value)} {d.duration_unit} left</Badge>
    }
    if (d.amount != null) {
      return <Badge variant="secondary">{fmtAmount(d.amount)} balance</Badge>
    }
    return null
  }

  return (
    <div className="bg-surface border border-border rounded-[14px] p-5">
      <div className="flex items-center gap-3 mb-4">
        <h2 className="font-semibold">My Debts</h2>
        <Badge variant="secondary">
          {left === 0 && debts.length > 0 ? 'all settled' : `${left} of ${debts.length} left`}
        </Badge>
        <Button className="ml-auto" onClick={openNew}>+ New Debt</Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-10"><span className="w-5 h-5 border-2 border-border-strong border-t-primary rounded-full animate-spin" /></div>
      ) : debts.length === 0 ? (
        <EmptyState text="No debts yet. Click &quot;+ New Debt&quot; to add one." />
      ) : (
        <div className="space-y-2">
          {debts.map((d) => {
            const kind = adjustTarget(d)
            return (
              <div key={d.id} className="flex items-center gap-3 bg-panel border border-border rounded-[10px] px-3 py-2.5">
                <button
                  onClick={() => toggle(d)}
                  disabled={toggling === d.id}
                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                    d.done ? 'bg-success border-success' : 'border-border-strong hover:border-primary'
                  }`}
                >
                  {d.done && <span className="text-white text-[10px] font-bold">✓</span>}
                </button>
                <span className={`flex-1 text-sm ${d.done ? 'line-through text-faint' : ''}`}>{d.title}</span>
                {metricBadge(d)}
                {kind && (
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline" size="sm" className="h-7 w-7 p-0"
                      disabled={adjusting === d.id}
                      onClick={() => adjust(d, -1)}
                      title={kind === 'duration' ? 'Decrease duration' : 'Decrease balance'}
                    >−</Button>
                    <Button
                      variant="outline" size="sm" className="h-7 w-7 p-0"
                      disabled={adjusting === d.id}
                      onClick={() => adjust(d, 1)}
                      title={kind === 'duration' ? 'Increase duration' : 'Increase balance'}
                    >+</Button>
                  </div>
                )}
                <Button variant="ghost" size="sm" onClick={() => openEdit(d)}>Edit</Button>
                <button onClick={() => setDeleteTarget(d)} className="text-faint hover:text-danger px-1.5 py-1 text-sm leading-none">&times;</button>
              </div>
            )
          })}
        </div>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Debt' : 'New Debt'}>
        <form onSubmit={save} className="space-y-4">
          <Field label="Debt">
            <input className={inputCls} required maxLength={200} placeholder="e.g. 5 azn mama" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Balance / amount (optional)">
              <input className={inputCls} type="number" min={0} step="any" placeholder="e.g. 120" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            </Field>
            <Field label="Duration / installments (optional)">
              <div className="flex gap-2">
                <input className={inputCls} type="number" min={0} step="any" placeholder="e.g. 12" value={form.duration_value} onChange={(e) => setForm({ ...form, duration_value: e.target.value })} />
                <select className={`${inputCls} w-28`} value={form.duration_unit} onChange={(e) => setForm({ ...form, duration_unit: e.target.value as DebtForm['duration_unit'] })}>
                  <option value="">—</option>
                  <option value="months">Months</option>
                  <option value="years">Years</option>
                </select>
              </div>
            </Field>
          </div>
          <p className="text-[11px] text-faint">The +/− quick controls adjust duration when set, otherwise balance.</p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-[10px] border border-border text-muted hover:text-text text-sm">Cancel</button>
            <button type="submit" disabled={saving || !form.title.trim()} className="px-4 py-2 rounded-[10px] bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-sm font-medium">
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Debt'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        busy={deleting}
        title="Delete Debt"
        message={`Delete "${deleteTarget?.title}"? This cannot be undone.`}
      />
    </div>
  )
}
