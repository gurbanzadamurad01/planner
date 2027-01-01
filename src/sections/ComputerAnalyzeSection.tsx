import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import type { ComputerEntry } from '../types'
import { ConfirmModal, EmptyState, Field, Modal, inputCls, Spinner } from '../components/ui'
import { useToast } from '../components/Toast'

const withUnit = (v: string | null, unit: string) => (v && v.trim() ? `${v.trim()} ${unit}` : '—')

export default function ComputerAnalyzeSection() {
  const { push } = useToast()
  const [items, setItems] = useState<ComputerEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<ComputerEntry | null>(null)
  const [sn, setSn] = useState('')
  const [cpu, setCpu] = useState('')
  const [battery, setBattery] = useState('')
  const [ssd, setSsd] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<ComputerEntry | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = async () => {
    const { data, error } = await supabase.from('computer_analyze').select('*').order('created_at', { ascending: false })
    if (error) push('Failed to load entries', 'error')
    else setItems((data as ComputerEntry[]) || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const openNew = () => { setEditing(null); setSn(''); setCpu(''); setBattery(''); setSsd(''); setNotes(''); setFormOpen(true) }
  const openEdit = (c: ComputerEntry) => {
    setEditing(c)
    setSn(c.serial_number); setCpu(c.cpu || ''); setBattery(c.battery || ''); setSsd(c.ssd || ''); setNotes(c.notes || '')
    setFormOpen(true)
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!sn.trim()) return
    setSaving(true)
    const payload = {
      serial_number: sn.trim().slice(0, 100),
      cpu: cpu.trim() || null,
      battery: battery.trim() || null,
      ssd: ssd.trim() || null,
      notes: notes.trim().slice(0, 2000) || null,
    }
    const { error } = editing
      ? await supabase.from('computer_analyze').update(payload).eq('id', editing.id)
      : await supabase.from('computer_analyze').insert(payload)
    setSaving(false)
    if (error) push('Failed to save entry', 'error')
    else {
      push(editing ? 'Entry updated' : 'Entry created', 'success')
      setFormOpen(false)
      load()
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    const { error } = await supabase.from('computer_analyze').delete().eq('id', deleteTarget.id)
    setDeleting(false)
    if (error) push('Failed to delete', 'error')
    else {
      push('Entry deleted', 'success')
      setDeleteTarget(null)
      load()
    }
  }

  const btn = 'px-2 py-1 rounded-md text-xs text-muted hover:text-text hover:bg-panel transition-colors'

  return (
    <div className="bg-surface border border-border rounded-[14px] p-5">
      <div className="flex items-center gap-3 mb-4">
        <h2 className="font-semibold">Computer Analyze</h2>
        <span className="text-xs px-2 py-0.5 rounded-full bg-panel border border-border text-muted">{items.length} computers</span>
        <button
          onClick={openNew}
          className="ml-auto px-3 py-1.5 rounded-[10px] bg-primary hover:bg-primary-hover text-white text-sm font-medium transition-all hover:-translate-y-px"
        >
          + New Entry
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-10"><Spinner /></div>
      ) : items.length === 0 ? (
        <EmptyState text="No entries yet. Click &quot;+ New Entry&quot; to add one." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[560px]">
            <thead>
              <tr className="text-left text-xs text-faint border-b border-border">
                <th className="pb-2 pr-3 font-medium">S/N</th>
                <th className="pb-2 pr-3 font-medium">CPU</th>
                <th className="pb-2 pr-3 font-medium">Battery</th>
                <th className="pb-2 pr-3 font-medium">SSD</th>
                <th className="pb-2 pr-3 font-medium">Notes</th>
                <th className="pb-2 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((c) => (
                <tr key={c.id} className="border-b border-border/50 hover:bg-panel/50 transition-colors">
                  <td className="py-2.5 pr-3 font-medium">{c.serial_number}</td>
                  <td className="py-2.5 pr-3 text-muted">{withUnit(c.cpu, '°C')}</td>
                  <td className="py-2.5 pr-3 text-muted">{withUnit(c.battery, '%')}</td>
                  <td className="py-2.5 pr-3 text-muted">{withUnit(c.ssd, '%')}</td>
                  <td className="py-2.5 pr-3 text-muted max-w-[220px]"><div className="line-clamp-2 whitespace-pre-wrap">{c.notes || '—'}</div></td>
                  <td className="py-2.5">
                    <div className="flex gap-1">
                      <button className={btn} onClick={() => openEdit(c)}>Edit</button>
                      <button className={`${btn} hover:text-danger`} onClick={() => setDeleteTarget(c)}>Del</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Entry' : 'New Entry'}>
        <form onSubmit={save} className="space-y-4">
          <Field label="S/N">
            <input className={inputCls} required maxLength={100} value={sn} onChange={(e) => setSn(e.target.value)} />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="CPU temp (°C)">
              <input className={inputCls} value={cpu} onChange={(e) => setCpu(e.target.value)} placeholder="e.g. 45" />
            </Field>
            <Field label="Battery health (%)">
              <input className={inputCls} type="number" min={0} max={100} value={battery} onChange={(e) => setBattery(e.target.value)} placeholder="e.g. 88" />
            </Field>
            <Field label="SSD health (%)">
              <input className={inputCls} type="number" min={0} max={100} value={ssd} onChange={(e) => setSsd(e.target.value)} placeholder="e.g. 95" />
            </Field>
          </div>
          <Field label="Notes (optional)">
            <textarea className={inputCls} rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-[10px] border border-border text-muted hover:text-text text-sm">Cancel</button>
            <button type="submit" disabled={saving || !sn.trim()} className="px-4 py-2 rounded-[10px] bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-sm font-medium">
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Entry'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        busy={deleting}
        title="Delete Entry"
        message={`Delete entry "${deleteTarget?.serial_number}"? This cannot be undone.`}
      />
    </div>
  )
}
