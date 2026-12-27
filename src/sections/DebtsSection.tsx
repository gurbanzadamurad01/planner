import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import type { Debt } from '../types'
import { ConfirmModal, EmptyState, Field, Modal, inputCls } from '../components/ui'
import { useToast } from '../components/Toast'

export default function DebtsSection() {
  const { push } = useToast()
  const [debts, setDebts] = useState<Debt[]>([])
  const [loading, setLoading] = useState(true)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Debt | null>(null)
  const [title, setTitle] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Debt | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [toggling, setToggling] = useState<string | null>(null)

  const load = async () => {
    const { data, error } = await supabase.from('debts').select('*').order('created_at', { ascending: true })
    if (error) push('Failed to load debts', 'error')
    else setDebts((data as Debt[]) || [])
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
      push('Failed to update', 'error')
      setDebts((ds) => ds.map((x) => (x.id === d.id ? { ...x, done: d.done } : x)))
    }
  }

  const openNew = () => { setEditing(null); setTitle(''); setFormOpen(true) }
  const openEdit = (d: Debt) => { setEditing(d); setTitle(d.title); setFormOpen(true) }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    setSaving(true)
    const payload = { title: title.trim().slice(0, 200) }
    const { error } = editing
      ? await supabase.from('debts').update(payload).eq('id', editing.id)
      : await supabase.from('debts').insert(payload)
    setSaving(false)
    if (error) push('Failed to save debt', 'error')
    else {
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
    if (error) push('Failed to delete', 'error')
    else {
      push('Debt deleted', 'success')
      setDeleteTarget(null)
      load()
    }
  }

  return (
    <div className="bg-surface border border-border rounded-[14px] p-5">
      <div className="flex items-center gap-3 mb-4">
        <h2 className="font-semibold">My Debts</h2>
        <span className="text-xs px-2 py-0.5 rounded-full bg-panel border border-border text-muted">
          {left === 0 && debts.length > 0 ? 'all settled' : `${left} of ${debts.length} left`}
        </span>
        <button
          onClick={openNew}
          className="ml-auto px-3 py-1.5 rounded-[10px] bg-primary hover:bg-primary-hover text-white text-sm font-medium transition-all hover:-translate-y-px"
        >
          + New Debt
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-10"><span className="inline-block w-4 h-4 border-2 border-border-strong border-t-primary rounded-full animate-spin" /></div>
      ) : debts.length === 0 ? (
        <EmptyState text="No debts yet. Click &quot;+ New Debt&quot; to add one." />
      ) : (
        <div className="space-y-2">
          {debts.map((d) => (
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
              <button onClick={() => openEdit(d)} className="text-xs text-muted hover:text-text px-2 py-1">Edit</button>
              <button onClick={() => setDeleteTarget(d)} className="text-faint hover:text-danger px-1.5 py-1 text-sm leading-none">&times;</button>
            </div>
          ))}
        </div>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Debt' : 'New Debt'}>
        <form onSubmit={save} className="space-y-4">
          <Field label="Debt">
            <input className={inputCls} required maxLength={200} placeholder="e.g. 5 azn mama" value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-[10px] border border-border text-muted hover:text-text text-sm">Cancel</button>
            <button type="submit" disabled={saving || !title.trim()} className="px-4 py-2 rounded-[10px] bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-sm font-medium">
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
