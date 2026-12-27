import { useEffect, useRef, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import type { BackupRecord } from '../types'
import { ConfirmModal, EmptyState, Field, Modal, inputCls, Spinner } from '../components/ui'
import { useToast } from '../components/Toast'

interface BackupForm {
  computer_name: string
  os: string
  drivers: string
  programs: string
  ipv4: string
}

const emptyForm: BackupForm = { computer_name: '', os: '', drivers: '', programs: '', ipv4: '' }
const MAX_JSON_BYTES = 2 * 1024 * 1024

const clip = (v: unknown, max: number): string | null => {
  if (v == null) return null
  const s = String(v).trim()
  return s ? s.slice(0, max) : null
}

export default function BackupSection() {
  const { push } = useToast()
  const [records, setRecords] = useState<BackupRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [importing, setImporting] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<BackupRecord | null>(null)
  const [form, setForm] = useState<BackupForm>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<BackupRecord | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = async () => {
    const { data, error } = await supabase.from('backups').select('*').order('created_at', { ascending: false })
    if (error) push('Failed to load records', 'error')
    else setRecords((data as BackupRecord[]) || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const openNew = () => { setEditing(null); setForm(emptyForm); setFormOpen(true) }
  const openEdit = (r: BackupRecord) => {
    setEditing(r)
    setForm({
      computer_name: r.computer_name,
      os: r.os || '',
      drivers: r.drivers || '',
      programs: r.programs || '',
      ipv4: r.ipv4 || '',
    })
    setFormOpen(true)
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.computer_name.trim()) return
    setSaving(true)
    const payload = {
      computer_name: form.computer_name.trim().slice(0, 100),
      os: clip(form.os, 200),
      drivers: clip(form.drivers, 2000),
      programs: clip(form.programs, 2000),
      ipv4: clip(form.ipv4, 45),
    }
    const { error } = editing
      ? await supabase.from('backups').update(payload).eq('id', editing.id)
      : await supabase.from('backups').insert(payload)
    setSaving(false)
    if (error) push('Failed to save record', 'error')
    else {
      push(editing ? 'Record updated' : 'Record created', 'success')
      setFormOpen(false)
      load()
    }
  }

  const importJson = async (file: File) => {
    if (file.size > MAX_JSON_BYTES) {
      push('File too large (max 2 MB)', 'error')
      return
    }
    setImporting(true)
    try {
      const text = await file.text()
      const parsed = JSON.parse(text)
      const arr: unknown[] = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.records) ? parsed.records : null
      if (!arr) throw new Error('bad shape')

      const seen = new Set(records.map((r) => `${r.computer_name}|${(r.ipv4 || '').toLowerCase()}`))
      const rows: Record<string, string | null>[] = []
      let skipped = 0
      for (const item of arr) {
        if (typeof item !== 'object' || item === null) { skipped++; continue }
        const o = item as Record<string, unknown>
        const name = clip(o.computer_name ?? o.name, 100)
        if (!name) { skipped++; continue }
        const ipv4 = clip(o.ipv4, 45)
        const key = `${name.toLowerCase()}|${(ipv4 || '').toLowerCase()}`
        if (seen.has(key)) { skipped++; continue }
        seen.add(key)
        rows.push({
          computer_name: name,
          os: clip(o.os, 200),
          drivers: clip(o.drivers, 2000),
          programs: clip(o.programs, 2000),
          ipv4,
        })
      }
      if (rows.length === 0) {
        push(`Imported 0 record(s), skipped ${skipped}.`, 'info')
        return
      }
      const { error } = await supabase.from('backups').insert(rows)
      if (error) throw error
      push(`Imported ${rows.length} record(s), skipped ${skipped}.`, 'success')
      load()
    } catch {
      push('Invalid JSON file', 'error')
    } finally {
      setImporting(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    const { error } = await supabase.from('backups').delete().eq('id', deleteTarget.id)
    setDeleting(false)
    if (error) push('Failed to delete', 'error')
    else {
      push('Record deleted', 'success')
      setDeleteTarget(null)
      load()
    }
  }

  const btn = 'px-2 py-1 rounded-md text-xs text-muted hover:text-text hover:bg-panel transition-colors'

  return (
    <div className="bg-surface border border-border rounded-[14px] p-5">
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <h2 className="font-semibold">Backup</h2>
        <span className="text-xs px-2 py-0.5 rounded-full bg-panel border border-border text-muted">{records.length} records</span>
        <div className="ml-auto flex gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])}
          />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={importing}
            className="px-3 py-1.5 rounded-[10px] border border-border text-sm text-muted hover:text-text hover:border-border-strong transition-all hover:-translate-y-px disabled:opacity-50"
          >
            {importing ? 'Importing…' : 'Import JSON'}
          </button>
          <button
            onClick={openNew}
            className="px-3 py-1.5 rounded-[10px] bg-primary hover:bg-primary-hover text-white text-sm font-medium transition-all hover:-translate-y-px"
          >
            + New Record
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-10"><Spinner /></div>
      ) : records.length === 0 ? (
        <EmptyState text="No backup records yet. Add one manually or import a JSON file." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[720px]">
            <thead>
              <tr className="text-left text-xs text-faint border-b border-border">
                <th className="pb-2 pr-3 font-medium">Computer Name</th>
                <th className="pb-2 pr-3 font-medium">OS</th>
                <th className="pb-2 pr-3 font-medium">Device Manager / Drivers</th>
                <th className="pb-2 pr-3 font-medium">Programs</th>
                <th className="pb-2 pr-3 font-medium">IPv4</th>
                <th className="pb-2 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.id} className="border-b border-border/50 hover:bg-panel/50 transition-colors align-top">
                  <td className="py-2.5 pr-3 font-medium whitespace-nowrap">{r.computer_name}</td>
                  <td className="py-2.5 pr-3 text-muted max-w-[140px] truncate">{r.os || '—'}</td>
                  <td className="py-2.5 pr-3 text-muted max-w-[200px]"><div className="line-clamp-2 whitespace-pre-wrap">{r.drivers || '—'}</div></td>
                  <td className="py-2.5 pr-3 text-muted max-w-[200px]"><div className="line-clamp-2 whitespace-pre-wrap">{r.programs || '—'}</div></td>
                  <td className="py-2.5 pr-3 text-muted font-mono text-xs whitespace-nowrap">{r.ipv4 || '—'}</td>
                  <td className="py-2.5">
                    <div className="flex gap-1">
                      <button className={btn} onClick={() => openEdit(r)}>Edit</button>
                      <button className={`${btn} hover:text-danger`} onClick={() => setDeleteTarget(r)}>Del</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Record' : 'New Record'} wide>
        <form onSubmit={save} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Computer Name">
              <input className={inputCls} required maxLength={100} value={form.computer_name} onChange={(e) => setForm({ ...form, computer_name: e.target.value })} />
            </Field>
            <Field label="OS">
              <input className={inputCls} maxLength={200} value={form.os} onChange={(e) => setForm({ ...form, os: e.target.value })} />
            </Field>
          </div>
          <Field label="Device Manager / Drivers">
            <textarea className={inputCls} rows={3} maxLength={2000} value={form.drivers} onChange={(e) => setForm({ ...form, drivers: e.target.value })} />
          </Field>
          <Field label="Programs">
            <textarea className={inputCls} rows={3} maxLength={2000} value={form.programs} onChange={(e) => setForm({ ...form, programs: e.target.value })} />
          </Field>
          <Field label="IPv4">
            <input className={inputCls} maxLength={45} value={form.ipv4} onChange={(e) => setForm({ ...form, ipv4: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-[10px] border border-border text-muted hover:text-text text-sm">Cancel</button>
            <button type="submit" disabled={saving || !form.computer_name.trim()} className="px-4 py-2 rounded-[10px] bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-sm font-medium">
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Record'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        busy={deleting}
        title="Delete Record"
        message={`Delete backup record "${deleteTarget?.computer_name}"? This cannot be undone.`}
      />
    </div>
  )
}
