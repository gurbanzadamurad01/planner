import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { chipTone, fmtCreated } from '../lib/utils'
import type { Task } from '../types'
import { ConfirmModal, EmptyState, Field, Modal, inputCls, Spinner } from '../components/ui'
import { useToast } from '../components/Toast'

interface TaskForm {
  section: string
  label: string
  description: string
}

const emptyForm: TaskForm = { section: '', label: '', description: '' }

export default function TasksSection() {
  const { push } = useToast()
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [sectionFilter, setSectionFilter] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Task | null>(null)
  const [form, setForm] = useState<TaskForm>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [details, setDetails] = useState<Task | null>(null)
  const [copyTarget, setCopyTarget] = useState<Task | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = async () => {
    const { data, error } = await supabase.from('tasks').select('*').order('created_at', { ascending: false })
    if (error) push('Failed to load tasks', 'error')
    else setTasks((data as Task[]) || [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const sections = useMemo(
    () => [...new Set(tasks.map((t) => t.section || 'General'))].sort(),
    [tasks],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return tasks.filter((t) => {
      if (sectionFilter && (t.section || 'General') !== sectionFilter) return false
      if (q && !(`${t.label} ${t.description || ''}`.toLowerCase().includes(q))) return false
      return true
    })
  }, [tasks, search, sectionFilter])

  const openNew = () => { setEditing(null); setForm(emptyForm); setFormOpen(true) }
  const openEdit = (t: Task) => {
    setEditing(t)
    setForm({ section: t.section || '', label: t.label, description: t.description || '' })
    setFormOpen(true)
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.label.trim()) return
    setSaving(true)
    const payload = {
      section: form.section.trim().slice(0, 60) || 'General',
      label: form.label.trim().slice(0, 200),
      description: form.description.trim().slice(0, 2000) || null,
    }
    const { error } = editing
      ? await supabase.from('tasks').update(payload).eq('id', editing.id)
      : await supabase.from('tasks').insert(payload)
    setSaving(false)
    if (error) push('Failed to save task', 'error')
    else {
      push(editing ? 'Task updated' : 'Task created', 'success')
      setFormOpen(false)
      load()
    }
  }

  const duplicate = async () => {
    if (!copyTarget) return
    const { error } = await supabase.from('tasks').insert({
      section: copyTarget.section,
      label: copyTarget.label,
      description: copyTarget.description,
    })
    if (error) push('Failed to duplicate', 'error')
    else {
      push('Task duplicated', 'success')
      setCopyTarget(null)
      load()
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    const { error } = await supabase.from('tasks').delete().eq('id', deleteTarget.id)
    setDeleting(false)
    if (error) push('Failed to delete', 'error')
    else {
      push('Task deleted', 'success')
      setDeleteTarget(null)
      load()
    }
  }

  const btn = 'px-2 py-1 rounded-md text-xs text-muted hover:text-text hover:bg-panel transition-colors'

  return (
    <div className="bg-surface border border-border rounded-[14px] p-5">
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <h2 className="font-semibold">All Tasks</h2>
        <span className="text-xs px-2 py-0.5 rounded-full bg-panel border border-border text-muted">{tasks.length}</span>
        <button
          onClick={openNew}
          className="ml-auto px-3 py-1.5 rounded-[10px] bg-primary hover:bg-primary-hover text-white text-sm font-medium transition-all hover:-translate-y-px"
        >
          + New Task
        </button>
      </div>

      <div className="flex gap-2 mb-4 flex-wrap">
        <input
          className={`${inputCls} max-w-xs`}
          placeholder="Search label or description…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className={`${inputCls} max-w-[180px]`} value={sectionFilter} onChange={(e) => setSectionFilter(e.target.value)}>
          <option value="">All sections</option>
          {sections.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        {(search || sectionFilter) && (
          <span className="text-xs text-faint self-center">{filtered.length} of {tasks.length} tasks</span>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-10"><Spinner /></div>
      ) : filtered.length === 0 ? (
        <EmptyState text={tasks.length === 0 ? 'No tasks yet. Click "+ New Task" to add one.' : 'No tasks match your filters.'} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[640px]">
            <thead>
              <tr className="text-left text-xs text-faint border-b border-border">
                <th className="pb-2 pr-3 font-medium">Section</th>
                <th className="pb-2 pr-3 font-medium">Label</th>
                <th className="pb-2 pr-3 font-medium">Description</th>
                <th className="pb-2 pr-3 font-medium">Created</th>
                <th className="pb-2 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => {
                const sec = t.section || 'General'
                return (
                  <tr key={t.id} className="border-b border-border/50 hover:bg-panel/50 transition-colors">
                    <td className="py-2.5 pr-3">
                      <span className={`text-[11px] px-2 py-0.5 rounded-full border ${chipTone(sec)}`}>{sec}</span>
                    </td>
                    <td className="py-2.5 pr-3 font-medium max-w-[180px] truncate">{t.label}</td>
                    <td className="py-2.5 pr-3 text-muted max-w-[240px] truncate">{t.description || '—'}</td>
                    <td className="py-2.5 pr-3 text-muted whitespace-nowrap">{fmtCreated(t.created_at)}</td>
                    <td className="py-2.5">
                      <div className="flex gap-1">
                        <button className={btn} onClick={() => setDetails(t)} title="Details">Info</button>
                        <button className={btn} onClick={() => setCopyTarget(t)} title="Duplicate">Copy</button>
                        <button className={btn} onClick={() => openEdit(t)} title="Edit">Edit</button>
                        <button className={`${btn} hover:text-danger`} onClick={() => setDeleteTarget(t)} title="Delete">Del</button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Form modal */}
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Task' : 'New Task'}>
        <form onSubmit={save} className="space-y-4">
          <Field label="Section">
            <input
              className={inputCls}
              list="task-sections"
              maxLength={60}
              placeholder="General"
              value={form.section}
              onChange={(e) => setForm({ ...form, section: e.target.value })}
            />
            <datalist id="task-sections">
              {sections.map((s) => <option key={s} value={s} />)}
            </datalist>
          </Field>
          <Field label="Label">
            <input className={inputCls} required maxLength={200} value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
          </Field>
          <Field label="Description">
            <textarea className={inputCls} rows={4} maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-[10px] border border-border text-muted hover:text-text text-sm">Cancel</button>
            <button type="submit" disabled={saving || !form.label.trim()} className="px-4 py-2 rounded-[10px] bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-sm font-medium">
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Details modal */}
      <Modal open={!!details} onClose={() => setDetails(null)} title="Task Details">
        {details && (
          <div className="space-y-3 text-sm">
            <div><span className="text-faint">Section:</span> <span className={`ml-1 text-[11px] px-2 py-0.5 rounded-full border ${chipTone(details.section || 'General')}`}>{details.section || 'General'}</span></div>
            <div><span className="text-faint">Label:</span> <span className="ml-1">{details.label}</span></div>
            <div><span className="text-faint">Created:</span> <span className="ml-1">{fmtCreated(details.created_at)}</span></div>
            <div>
              <div className="text-faint mb-1">Description:</div>
              <div className="bg-panel border border-border rounded-[10px] p-3 whitespace-pre-wrap text-muted">{details.description || '—'}</div>
            </div>
          </div>
        )}
      </Modal>

      {/* Copy confirm */}
      <ConfirmModal
        open={!!copyTarget}
        onClose={() => setCopyTarget(null)}
        onConfirm={duplicate}
        title="Duplicate Task"
        message={`Create a copy of "${copyTarget?.label}"?`}
        confirmLabel="Duplicate"
      />

      <ConfirmModal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        busy={deleting}
        title="Delete Task"
        message={`Delete "${deleteTarget?.label}"? This cannot be undone.`}
      />
    </div>
  )
}
