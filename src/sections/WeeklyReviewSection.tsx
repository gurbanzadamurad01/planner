import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { fmtCreated } from '../lib/utils'
import type { WeeklyReview } from '../types'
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

interface ReviewForm {
  title: string
  description: string
}

const emptyForm: ReviewForm = { title: '', description: '' }

// Local YYYY-MM-DD of an ISO timestamp, for date filtering.
function localDateKey(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export default function WeeklyReviewSection() {
  const { push } = useToast()
  const [reviews, setReviews] = useState<WeeklyReview[]>([])
  const [loading, setLoading] = useState(true)
  const [dateFilter, setDateFilter] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<WeeklyReview | null>(null)
  const [form, setForm] = useState<ReviewForm>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<WeeklyReview | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = async () => {
    const { data, error } = await supabase.from('weekly_reviews').select('*').order('created_at', { ascending: false })
    if (error) {
      console.error('weekly_reviews load failed', error)
      push('Failed to load reviews', 'error')
    } else setReviews((data as WeeklyReview[]) || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const filtered = useMemo(
    () => (dateFilter ? reviews.filter((r) => localDateKey(r.created_at) === dateFilter) : reviews),
    [reviews, dateFilter],
  )

  const openNew = () => { setEditing(null); setForm(emptyForm); setFormOpen(true) }
  const openEdit = (r: WeeklyReview) => {
    setEditing(r)
    setForm({ title: r.title || '', description: r.description || '' })
    setFormOpen(true)
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.title.trim()) return
    setSaving(true)
    const payload = {
      title: form.title.trim().slice(0, 200),
      description: form.description.trim().slice(0, 8000) || null,
    }
    const { error } = editing
      ? await supabase.from('weekly_reviews').update(payload).eq('id', editing.id)
      : await supabase.from('weekly_reviews').insert(payload)
    setSaving(false)
    if (error) {
      console.error('weekly_reviews save failed', error)
      push(error.message || 'Failed to save review', 'error')
    } else {
      push(editing ? 'Review updated' : 'Review saved', 'success')
      setFormOpen(false)
      load()
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    const { error } = await supabase.from('weekly_reviews').delete().eq('id', deleteTarget.id)
    setDeleting(false)
    if (error) {
      console.error('weekly_reviews delete failed', error)
      push('Failed to delete', 'error')
    } else {
      push('Review deleted', 'success')
      setDeleteTarget(null)
      load()
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Weekly Review</CardTitle>
        <Badge variant="secondary">{filtered.length} {filtered.length === 1 ? 'entry' : 'entries'}</Badge>
        <div className="ml-auto flex items-center gap-2">
          <Input
            type="date"
            className="w-[150px]"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            title="Filter by date"
          />
          {dateFilter && (
            <Button variant="ghost" size="sm" onClick={() => setDateFilter('')}>
              Clear
            </Button>
          )}
          <Button onClick={openNew}>+ New Review</Button>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-10"><span className="w-5 h-5 border-2 border-border-strong border-t-primary rounded-full animate-spin" /></div>
        ) : filtered.length === 0 ? (
          <EmptyState
            text={
              reviews.length === 0
                ? 'No reviews yet. Click "+ New Review" to write one.'
                : 'No reviews on this date.'
            }
          />
        ) : (
          <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
            {filtered.map((r) => (
              <div key={r.id} className="bg-panel border border-border rounded-[14px] p-4 flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-sm">{r.title || 'Untitled'}</div>
                  <span className="text-[11px] text-faint whitespace-nowrap">{fmtCreated(r.created_at)}</span>
                </div>
                {r.description && (
                  <p className="text-sm text-muted mt-2 whitespace-pre-wrap flex-1">{r.description}</p>
                )}
                <div className="flex gap-2 mt-3">
                  <Button variant="outline" size="sm" onClick={() => openEdit(r)}>Edit</Button>
                  <Button variant="ghost" size="sm" className="text-muted hover:text-danger" onClick={() => setDeleteTarget(r)}>Delete</Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent wide>
          <DialogHeader><DialogTitle>{editing ? 'Edit Review' : 'New Review'}</DialogTitle></DialogHeader>
          <DialogBody>
            <form onSubmit={save} className="space-y-4">
              <label className="block">
                <span className="block text-xs font-medium text-muted mb-1.5">Title</span>
                <Input required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </label>
              <label className="block">
                <span className="block text-xs font-medium text-muted mb-1.5">Description</span>
                <Textarea rows={8} maxLength={8000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </label>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={saving || !form.title.trim()}>
                  {saving ? 'Saving…' : editing ? 'Save Changes' : 'Save Review'}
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
        title="Delete Review"
        message={`Delete "${deleteTarget?.title || 'Untitled'}"? This cannot be undone.`}
      />
    </Card>
  )
}
