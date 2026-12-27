import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { chipTone, fmtDate } from '../lib/utils'
import type { Post } from '../types'
import { ConfirmModal, EmptyState, Field, Modal, inputCls, Spinner } from '../components/ui'
import { useToast } from '../components/Toast'

const PLATFORMS = ['LinkedIn', 'Instagram', 'YouTube', 'X (Twitter)', 'TikTok', 'Facebook', 'Other']

interface PostForm {
  title: string
  platform: string
  section: string
  timing: 'none' | 'exact' | 'range'
  postDate: string
  startDate: string
  endDate: string
  notes: string
}

const emptyForm: PostForm = { title: '', platform: 'LinkedIn', section: '', timing: 'none', postDate: '', startDate: '', endDate: '', notes: '' }

function timingLabel(p: Post): string {
  if (p.post_date) return fmtDate(p.post_date)
  if (p.start_date && p.end_date) return `${fmtDate(p.start_date)} → ${fmtDate(p.end_date)}`
  if (p.start_date) return `From ${fmtDate(p.start_date)}`
  return 'Not scheduled yet'
}

export default function PostsSection() {
  const { push } = useToast()
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Post | null>(null)
  const [form, setForm] = useState<PostForm>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Post | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = async () => {
    const { data, error } = await supabase.from('posts').select('*').order('created_at', { ascending: false })
    if (error) push('Failed to load posts', 'error')
    else setPosts((data as Post[]) || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const sections = useMemo(() => [...new Set(posts.map((p) => p.section || 'General'))].sort(), [posts])

  const openNew = () => { setEditing(null); setForm(emptyForm); setFormOpen(true) }
  const openEdit = (p: Post) => {
    setEditing(p)
    setForm({
      title: p.title,
      platform: p.platform || 'LinkedIn',
      section: p.section || '',
      timing: p.post_date ? 'exact' : p.start_date || p.end_date ? 'range' : 'none',
      postDate: p.post_date || '',
      startDate: p.start_date || '',
      endDate: p.end_date || '',
      notes: p.notes || '',
    })
    setFormOpen(true)
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.title.trim()) return
    if (form.timing === 'range' && form.startDate && form.endDate && form.startDate > form.endDate) {
      push('Start date must be before end date', 'error')
      return
    }
    setSaving(true)
    const payload = {
      title: form.title.trim().slice(0, 200),
      platform: form.platform || null,
      section: form.section.trim().slice(0, 60) || 'General',
      post_date: form.timing === 'exact' && form.postDate ? form.postDate : null,
      start_date: form.timing === 'range' ? form.startDate || null : null,
      end_date: form.timing === 'range' ? form.endDate || null : null,
      notes: form.notes.trim().slice(0, 2000) || null,
    }
    const { error } = editing
      ? await supabase.from('posts').update(payload).eq('id', editing.id)
      : await supabase.from('posts').insert(payload)
    setSaving(false)
    if (error) push('Failed to save post', 'error')
    else {
      push(editing ? 'Post updated' : 'Post created', 'success')
      setFormOpen(false)
      load()
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    const { error } = await supabase.from('posts').delete().eq('id', deleteTarget.id)
    setDeleting(false)
    if (error) push('Failed to delete', 'error')
    else {
      push('Post deleted', 'success')
      setDeleteTarget(null)
      load()
    }
  }

  return (
    <div className="bg-surface border border-border rounded-[14px] p-5">
      <div className="flex items-center gap-3 mb-4">
        <h2 className="font-semibold">My Posts</h2>
        <span className="text-xs px-2 py-0.5 rounded-full bg-panel border border-border text-muted">{posts.length}</span>
        <button
          onClick={openNew}
          className="ml-auto px-3 py-1.5 rounded-[10px] bg-primary hover:bg-primary-hover text-white text-sm font-medium transition-all hover:-translate-y-px"
        >
          + New Post
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-10"><Spinner /></div>
      ) : posts.length === 0 ? (
        <EmptyState text="No posts yet. Click &quot;+ New Post&quot; to add one." />
      ) : (
        <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
          {posts.map((p) => {
            const sec = p.section || 'General'
            return (
              <div key={p.id} className="bg-panel border border-border rounded-[14px] p-4 flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-sm">{p.title}</div>
                  {p.platform && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/40 whitespace-nowrap">{p.platform}</span>
                  )}
                </div>
                <div className="mt-2 flex items-center gap-2 flex-wrap">
                  <span className={`text-[11px] px-2 py-0.5 rounded-full border ${chipTone(sec)}`}>{sec}</span>
                  <span className="text-[11px] text-muted">{timingLabel(p)}</span>
                </div>
                {p.notes && <p className="text-xs text-muted mt-2 whitespace-pre-wrap flex-1">{p.notes}</p>}
                <div className="flex gap-2 mt-3">
                  <button onClick={() => openEdit(p)} className="px-3 py-1 rounded-[8px] border border-border text-xs text-muted hover:text-text hover:border-border-strong transition-colors">Edit</button>
                  <button onClick={() => setDeleteTarget(p)} className="px-3 py-1 rounded-[8px] border border-border text-xs text-muted hover:text-danger hover:border-danger/50 transition-colors">Delete</button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Post' : 'New Post'} wide>
        <form onSubmit={save} className="space-y-4">
          <Field label="Post idea">
            <input className={inputCls} required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Platform">
              <select className={inputCls} value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value })}>
                {PLATFORMS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </Field>
            <Field label="Section / topic">
              <input className={inputCls} list="post-sections" maxLength={60} placeholder="General" value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })} />
              <datalist id="post-sections">
                {sections.map((s) => <option key={s} value={s} />)}
              </datalist>
            </Field>
          </div>

          <Field label="Timing">
            <div className="flex bg-panel border border-border rounded-[10px] p-1">
              {([['none', 'Not scheduled'], ['exact', 'Exact date'], ['range', 'Date range']] as const).map(([v, l]) => (
                <button
                  type="button"
                  key={v}
                  onClick={() => setForm({ ...form, timing: v })}
                  className={`flex-1 py-1.5 rounded-[8px] text-xs font-medium transition-colors ${form.timing === v ? 'bg-primary text-white' : 'text-muted hover:text-text'}`}
                >
                  {l}
                </button>
              ))}
            </div>
          </Field>

          {form.timing === 'exact' && (
            <Field label="Post date">
              <input type="date" className={inputCls} value={form.postDate} onChange={(e) => setForm({ ...form, postDate: e.target.value })} />
            </Field>
          )}
          {form.timing === 'range' && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="From">
                <input type="date" className={inputCls} value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
              </Field>
              <Field label="To">
                <input type="date" className={inputCls} value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
              </Field>
            </div>
          )}

          <Field label="Notes">
            <textarea className={inputCls} rows={4} maxLength={2000} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-[10px] border border-border text-muted hover:text-text text-sm">Cancel</button>
            <button type="submit" disabled={saving || !form.title.trim()} className="px-4 py-2 rounded-[10px] bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-sm font-medium">
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Post'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        busy={deleting}
        title="Delete Post"
        message={`Delete "${deleteTarget?.title}"? This cannot be undone.`}
      />
    </div>
  )
}
