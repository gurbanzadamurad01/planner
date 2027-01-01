import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { fmtCreated } from '../lib/utils'
import type { VocabularyEntry } from '../types'
import { ConfirmModal, EmptyState } from '../components/ui'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Textarea } from '../components/ui/textarea'
import { Badge } from '../components/ui/badge'
import {
  Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle,
} from '../components/ui/dialog'
import { useToast } from '../components/Toast'

interface VocabForm {
  phrase: string
  meaning: string
  notes: string
}

const emptyForm: VocabForm = { phrase: '', meaning: '', notes: '' }

export default function VocabularySection() {
  const { push } = useToast()
  const [items, setItems] = useState<VocabularyEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<VocabularyEntry | null>(null)
  const [form, setForm] = useState<VocabForm>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<VocabularyEntry | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = async () => {
    const { data, error } = await supabase.from('vocabulary').select('*').order('created_at', { ascending: false })
    if (error) {
      console.error('vocabulary load failed', error)
      push('Failed to load vocabulary', 'error')
    } else setItems((data as VocabularyEntry[]) || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return items
    return items.filter((v) => `${v.phrase} ${v.meaning} ${v.notes || ''}`.toLowerCase().includes(q))
  }, [items, search])

  const openNew = () => { setEditing(null); setForm(emptyForm); setFormOpen(true) }
  const openEdit = (v: VocabularyEntry) => {
    setEditing(v)
    setForm({ phrase: v.phrase, meaning: v.meaning, notes: v.notes || '' })
    setFormOpen(true)
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.phrase.trim() || !form.meaning.trim()) return
    setSaving(true)
    const payload = {
      phrase: form.phrase.trim().slice(0, 200),
      meaning: form.meaning.trim().slice(0, 500),
      notes: form.notes.trim().slice(0, 2000) || null,
    }
    const { error } = editing
      ? await supabase.from('vocabulary').update(payload).eq('id', editing.id)
      : await supabase.from('vocabulary').insert(payload)
    setSaving(false)
    if (error) {
      console.error('vocabulary save failed', error)
      push(error.message || 'Failed to save entry', 'error')
    } else {
      push(editing ? 'Entry updated' : 'Entry added', 'success')
      setFormOpen(false)
      load()
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    const { error } = await supabase.from('vocabulary').delete().eq('id', deleteTarget.id)
    setDeleting(false)
    if (error) {
      console.error('vocabulary delete failed', error)
      push('Failed to delete', 'error')
    } else {
      push('Entry deleted', 'success')
      setDeleteTarget(null)
      load()
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Vocabulary &amp; Phrases</CardTitle>
        <Badge variant="secondary">{items.length}</Badge>
        <Input
          className="ml-auto max-w-xs"
          placeholder="Search words, meanings, notes…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Button onClick={openNew}>+ New Entry</Button>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-10"><span className="w-5 h-5 border-2 border-border-strong border-t-primary rounded-full animate-spin" /></div>
        ) : filtered.length === 0 ? (
          <EmptyState text={items.length === 0 ? 'No entries yet. Click "+ New Entry" to save a word or phrase.' : 'No entries match your search.'} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[640px]">
              <thead>
                <tr className="text-left text-xs text-faint border-b border-border">
                  <th className="pb-2 pr-3 font-medium">Word / Phrase</th>
                  <th className="pb-2 pr-3 font-medium">Meaning</th>
                  <th className="pb-2 pr-3 font-medium">Notes / Example</th>
                  <th className="pb-2 pr-3 font-medium">Added</th>
                  <th className="pb-2 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((v) => (
                  <tr key={v.id} className="border-b border-border/50 hover:bg-panel/50 transition-colors align-top">
                    <td className="py-2.5 pr-3 font-medium max-w-[200px]"><div className="line-clamp-2">{v.phrase}</div></td>
                    <td className="py-2.5 pr-3 text-muted max-w-[220px]"><div className="line-clamp-2">{v.meaning}</div></td>
                    <td className="py-2.5 pr-3 text-muted max-w-[240px]"><div className="line-clamp-2 whitespace-pre-wrap">{v.notes || '—'}</div></td>
                    <td className="py-2.5 pr-3 text-muted whitespace-nowrap">{fmtCreated(v.created_at)}</td>
                    <td className="py-2.5">
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(v)}>Edit</Button>
                        <Button variant="ghost" size="sm" className="text-muted hover:text-danger" onClick={() => setDeleteTarget(v)}>Del</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? 'Edit Entry' : 'New Entry'}</DialogTitle></DialogHeader>
          <DialogBody>
            <form onSubmit={save} className="space-y-4">
              <label className="block">
                <span className="block text-xs font-medium text-muted mb-1.5">Word / Phrase</span>
                <Input required maxLength={200} value={form.phrase} onChange={(e) => setForm({ ...form, phrase: e.target.value })} />
              </label>
              <label className="block">
                <span className="block text-xs font-medium text-muted mb-1.5">Meaning / Translation</span>
                <Textarea required rows={2} maxLength={500} value={form.meaning} onChange={(e) => setForm({ ...form, meaning: e.target.value })} />
              </label>
              <label className="block">
                <span className="block text-xs font-medium text-muted mb-1.5">Notes / Example sentence (optional)</span>
                <Textarea rows={3} maxLength={2000} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </label>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={saving || !form.phrase.trim() || !form.meaning.trim()}>
                  {saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Entry'}
                </Button>
              </div>
            </form>
          </DialogBody>
        </DialogContent>
      </Dialog>

      <ConfirmModal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        busy={deleting}
        title="Delete Entry"
        message={`Delete "${deleteTarget?.phrase}"? This cannot be undone.`}
      />
    </Card>
  )
}
