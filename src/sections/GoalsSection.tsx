import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { fmtCreated } from '../lib/utils'
import type { Goal } from '../types'
import { ConfirmModal, EmptyState, Field, Modal, inputCls, Spinner } from '../components/ui'
import { useToast } from '../components/Toast'

export default function GoalsSection() {
  const { push } = useToast()
  const [goals, setGoals] = useState<Goal[]>([])
  const [loading, setLoading] = useState(true)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Goal | null>(null)
  const [title, setTitle] = useState('')
  const [header, setHeader] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Goal | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = async () => {
    const { data, error } = await supabase.from('goals').select('*').order('created_at', { ascending: false })
    if (error) push('Failed to load goals', 'error')
    else setGoals((data as Goal[]) || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const openNew = () => { setEditing(null); setTitle(''); setHeader(''); setFormOpen(true) }
  const openEdit = (g: Goal) => { setEditing(g); setTitle(g.title); setHeader(g.header || ''); setFormOpen(true) }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    setSaving(true)
    const payload = { title: title.trim().slice(0, 200), header: header.trim().slice(0, 2000) || null }
    const { error } = editing
      ? await supabase.from('goals').update(payload).eq('id', editing.id)
      : await supabase.from('goals').insert(payload)
    setSaving(false)
    if (error) push('Failed to save goal', 'error')
    else {
      push(editing ? 'Goal updated' : 'Goal created', 'success')
      setFormOpen(false)
      load()
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    const { error } = await supabase.from('goals').delete().eq('id', deleteTarget.id)
    setDeleting(false)
    if (error) push('Failed to delete', 'error')
    else {
      push('Goal deleted', 'success')
      setDeleteTarget(null)
      load()
    }
  }

  return (
    <div className="bg-surface border border-border rounded-[14px] p-5">
      <div className="flex items-center gap-3 mb-4">
        <h2 className="font-semibold">My Goals</h2>
        <span className="text-xs px-2 py-0.5 rounded-full bg-panel border border-border text-muted">{goals.length}</span>
        <button
          onClick={openNew}
          className="ml-auto px-3 py-1.5 rounded-[10px] bg-primary hover:bg-primary-hover text-white text-sm font-medium transition-all hover:-translate-y-px"
        >
          + New Goal
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-10"><Spinner /></div>
      ) : goals.length === 0 ? (
        <EmptyState text="No goals yet. Click &quot;+ New Goal&quot; to add one." />
      ) : (
        <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
          {goals.map((g) => (
            <div key={g.id} className="bg-panel border border-border rounded-[14px] p-4 flex flex-col">
              <div className="font-semibold text-sm">{g.title}</div>
              {g.header && <p className="text-xs text-muted mt-2 whitespace-pre-wrap flex-1">{g.header}</p>}
              <div className="text-[11px] text-faint mt-3">Added {fmtCreated(g.created_at)}</div>
              <div className="flex gap-2 mt-3">
                <button onClick={() => openEdit(g)} className="px-3 py-1 rounded-[8px] border border-border text-xs text-muted hover:text-text hover:border-border-strong transition-colors">Edit</button>
                <button onClick={() => setDeleteTarget(g)} className="px-3 py-1 rounded-[8px] border border-border text-xs text-muted hover:text-danger hover:border-danger/50 transition-colors">Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Goal' : 'New Goal'}>
        <form onSubmit={save} className="space-y-4">
          <Field label="Title">
            <input className={inputCls} required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <Field label="Description">
            <textarea className={inputCls} rows={5} maxLength={2000} value={header} onChange={(e) => setHeader(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-[10px] border border-border text-muted hover:text-text text-sm">Cancel</button>
            <button type="submit" disabled={saving || !title.trim()} className="px-4 py-2 rounded-[10px] bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-sm font-medium">
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Goal'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        busy={deleting}
        title="Delete Goal"
        message={`Delete "${deleteTarget?.title}"? This cannot be undone.`}
      />
    </div>
  )
}
