import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Copy, Eye, EyeOff, Lock } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { decryptSecret, encryptSecret } from '../lib/vault'
import type { CredentialEntry } from '../types'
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

const VAULT_FLAG = 'ltp_vault_set'
const AUTO_LOCK_MS = 15 * 60 * 1000
const REVEAL_MS = 30 * 1000
const MASK = '••••••••'

interface CredForm {
  service_name: string
  username: string
  password: string
  notes: string
}

const emptyForm: CredForm = { service_name: '', username: '', password: '', notes: '' }

function PasswordCell({ cred, vaultPw }: { cred: CredentialEntry; vaultPw: string }) {
  const { push } = useToast()
  const [plain, setPlain] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  const reveal = async () => {
    if (plain != null) {
      setPlain(null)
      if (timer.current) clearTimeout(timer.current)
      return
    }
    setBusy(true)
    try {
      const pw = await decryptSecret(cred, vaultPw)
      setPlain(pw)
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => setPlain(null), REVEAL_MS)
    } catch (err) {
      console.error('credential decrypt failed', err)
      push('Could not decrypt — vault may be locked', 'error')
    } finally {
      setBusy(false)
    }
  }

  const copy = async () => {
    try {
      const pw = plain ?? (await decryptSecret(cred, vaultPw))
      await navigator.clipboard.writeText(pw)
      push('Password copied', 'success')
      if (plain == null) {
        setPlain(pw)
        if (timer.current) clearTimeout(timer.current)
        timer.current = setTimeout(() => setPlain(null), REVEAL_MS)
      }
    } catch (err) {
      console.error('credential copy failed', err)
      push('Copy failed', 'error')
    }
  }

  return (
    <div className="flex items-center gap-1.5">
      <span className="font-mono text-xs select-none">{plain ?? MASK}</span>
      <button onClick={reveal} disabled={busy} className="text-faint hover:text-primary transition-colors" title={plain ? 'Hide' : 'Reveal'}>
        {plain ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
      <button onClick={copy} className="text-faint hover:text-accent transition-colors" title="Copy password">
        <Copy className="w-4 h-4" />
      </button>
    </div>
  )
}

export default function CredentialsSection() {
  const { push } = useToast()
  const [phase, setPhase] = useState<'loading' | 'setup' | 'unlock' | 'unlocked'>('loading')
  const [vaultPw, setVaultPw] = useState('')
  const [setupPw, setSetupPw] = useState('')
  const [setupPw2, setSetupPw2] = useState('')
  const [unlockPw, setUnlockPw] = useState('')
  const [items, setItems] = useState<CredentialEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<CredentialEntry | null>(null)
  const [form, setForm] = useState<CredForm>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<CredentialEntry | null>(null)
  const [deleting, setDeleting] = useState(false)
  const lastActive = useRef(Date.now())

  const vaultExists = () => localStorage.getItem(VAULT_FLAG) === '1'

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('credentials').select('*').order('service_name', { ascending: true })
    if (error) {
      console.error('credentials load failed', error)
      push('Failed to load credentials', 'error')
    } else setItems((data as CredentialEntry[]) || [])
    setLoading(false)
  }, [push])

  useEffect(() => {
    ;(async () => {
      const { count } = await supabase.from('credentials').select('id', { count: 'exact', head: true })
      if (vaultExists() || (count ?? 0) > 0) setPhase('unlock')
      else setPhase('setup')
      setLoading(false)
    })()
  }, [])

  const lock = useCallback(() => {
    setVaultPw('')
    setUnlockPw('')
    setPhase('unlock')
  }, [])

  // Auto-lock after 15 min of inactivity (page reload also clears the in-memory key).
  useEffect(() => {
    if (phase !== 'unlocked') return
    lastActive.current = Date.now()
    const bump = () => { lastActive.current = Date.now() }
    window.addEventListener('click', bump)
    window.addEventListener('keydown', bump)
    const t = setInterval(() => {
      if (Date.now() - lastActive.current > AUTO_LOCK_MS) lock()
    }, 15000)
    return () => {
      window.removeEventListener('click', bump)
      window.removeEventListener('keydown', bump)
      clearInterval(t)
    }
  }, [phase, lock])

  const completeSetup = async () => {
    if (setupPw.length < 4) {
      push('Vault password must be at least 4 characters', 'error')
      return
    }
    if (setupPw !== setupPw2) {
      push('Passwords do not match', 'error')
      return
    }
    setBusy(true)
    try {
      // Verify the password actually works by encrypting+decrypting a test value.
      const enc = await encryptSecret('ltp-vault-check', setupPw)
      await decryptSecret(enc, setupPw)
      localStorage.setItem(VAULT_FLAG, '1')
      setVaultPw(setupPw)
      setSetupPw('')
      setSetupPw2('')
      setPhase('unlocked')
      await load()
    } catch (err) {
      console.error('vault setup failed', err)
      push('Failed to initialize vault', 'error')
    } finally {
      setBusy(false)
    }
  }

  const unlock = async () => {
    if (!unlockPw) return
    setBusy(true)
    try {
      // Verify against an existing entry when possible.
      const { data } = await supabase.from('credentials').select('encrypted_password, iv, salt').limit(1)
      if (data && data.length > 0) {
        await decryptSecret(data[0] as CredentialEntry, unlockPw)
      }
      setVaultPw(unlockPw)
      setUnlockPw('')
      setPhase('unlocked')
      await load()
    } catch {
      push('Incorrect vault password', 'error')
    } finally {
      setBusy(false)
    }
  }

  const openNew = () => { setEditing(null); setForm(emptyForm); setFormOpen(true) }
  const openEdit = (c: CredentialEntry) => {
    setEditing(c)
    setForm({ service_name: c.service_name, username: c.username || '', password: '', notes: c.notes || '' })
    setFormOpen(true)
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.service_name.trim()) return
    if (!editing && !form.password) {
      push('Password is required', 'error')
      return
    }
    setSaving(true)
    try {
      let encFields: { encrypted_password: string; iv: string; salt: string } | null = null
      if (form.password) {
        encFields = await encryptSecret(form.password, vaultPw)
      }
      const base = {
        service_name: form.service_name.trim().slice(0, 120),
        username: form.username.trim().slice(0, 200) || null,
        notes: form.notes.trim().slice(0, 2000) || null,
      }
      const { error } = editing
        ? await supabase
            .from('credentials')
            .update(encFields ? { ...base, ...encFields } : base)
            .eq('id', editing.id)
        : await supabase.from('credentials').insert({ ...base, ...encFields! })
      if (error) throw error
      push(editing ? 'Credential updated' : 'Credential saved', 'success')
      setFormOpen(false)
      load()
    } catch (err) {
      console.error('credential save failed', err)
      push(err instanceof Error ? err.message : 'Failed to save credential', 'error')
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    const { error } = await supabase.from('credentials').delete().eq('id', deleteTarget.id)
    setDeleting(false)
    if (error) {
      console.error('credential delete failed', error)
      push('Failed to delete', 'error')
    } else {
      push('Credential deleted', 'success')
      setDeleteTarget(null)
      load()
    }
  }

  const gateShell = (children: ReactNode) => (
    <Card>
      <CardHeader>
        <CardTitle>Credentials</CardTitle>
        <Badge variant="secondary">{items.length}</Badge>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )

  if (phase === 'loading') {
    return gateShell(<div className="flex justify-center py-10"><span className="w-5 h-5 border-2 border-border-strong border-t-primary rounded-full animate-spin" /></div>)
  }

  if (phase === 'setup') {
    return gateShell(
      <div className="max-w-sm mx-auto py-6 space-y-4">
        <div className="text-center">
          <div className="w-12 h-12 mx-auto rounded-[12px] bg-primary/15 border border-primary/40 flex items-center justify-center text-primary mb-3">
            <Lock className="w-6 h-6" />
          </div>
          <h3 className="font-semibold">Set your Vault Password</h3>
          <p className="text-sm text-muted mt-1">
            Passwords are encrypted on this device before saving. You'll enter this once per session.
          </p>
        </div>
        <Input type="password" placeholder="Vault password (min 4 chars)" value={setupPw} onChange={(e) => setSetupPw(e.target.value)} />
        <Input type="password" placeholder="Confirm vault password" value={setupPw2} onChange={(e) => setSetupPw2(e.target.value)} />
        <Button className="w-full" disabled={busy || !setupPw || !setupPw2} onClick={completeSetup}>
          {busy ? 'Setting up…' : 'Create Vault'}
        </Button>
      </div>,
    )
  }

  if (phase === 'unlock') {
    return gateShell(
      <div className="max-w-sm mx-auto py-6 space-y-4">
        <div className="text-center">
          <div className="w-12 h-12 mx-auto rounded-[12px] bg-primary/15 border border-primary/40 flex items-center justify-center text-primary mb-3">
            <Lock className="w-6 h-6" />
          </div>
          <h3 className="font-semibold">Vault Locked</h3>
          <p className="text-sm text-muted mt-1">Enter your vault password to view credentials.</p>
        </div>
        <Input
          type="password"
          placeholder="Vault password"
          value={unlockPw}
          onChange={(e) => setUnlockPw(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && unlock()}
          autoFocus
        />
        <Button className="w-full" disabled={busy || !unlockPw} onClick={unlock}>
          {busy ? 'Unlocking…' : 'Unlock'}
        </Button>
      </div>,
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Credentials</CardTitle>
        <Badge variant="secondary">{items.length}</Badge>
        <Button variant="outline" size="sm" className="ml-auto" onClick={lock}>
          <Lock className="w-3.5 h-3.5" /> Lock
        </Button>
        <Button onClick={openNew}>+ New Credential</Button>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-10"><span className="w-5 h-5 border-2 border-border-strong border-t-primary rounded-full animate-spin" /></div>
        ) : items.length === 0 ? (
          <EmptyState text="No credentials yet. Click &quot;+ New Credential&quot; to add one." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[640px]">
              <thead>
                <tr className="text-left text-xs text-faint border-b border-border">
                  <th className="pb-2 pr-3 font-medium">Service</th>
                  <th className="pb-2 pr-3 font-medium">Username / Email</th>
                  <th className="pb-2 pr-3 font-medium">Password</th>
                  <th className="pb-2 pr-3 font-medium">Notes / URL</th>
                  <th className="pb-2 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((c) => (
                  <tr key={c.id} className="border-b border-border/50 hover:bg-panel/50 transition-colors align-top">
                    <td className="py-2.5 pr-3 font-medium whitespace-nowrap">{c.service_name}</td>
                    <td className="py-2.5 pr-3 text-muted max-w-[180px] truncate">{c.username || '—'}</td>
                    <td className="py-2.5 pr-3"><PasswordCell cred={c} vaultPw={vaultPw} /></td>
                    <td className="py-2.5 pr-3 text-muted max-w-[200px]"><div className="line-clamp-2 whitespace-pre-wrap">{c.notes || '—'}</div></td>
                    <td className="py-2.5">
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(c)}>Edit</Button>
                        <Button variant="ghost" size="sm" className="text-muted hover:text-danger" onClick={() => setDeleteTarget(c)}>Del</Button>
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
          <DialogHeader><DialogTitle>{editing ? 'Edit Credential' : 'New Credential'}</DialogTitle></DialogHeader>
          <DialogBody>
            <form onSubmit={save} className="space-y-4">
              <label className="block">
                <span className="block text-xs font-medium text-muted mb-1.5">Account / Service Name</span>
                <Input required maxLength={120} value={form.service_name} onChange={(e) => setForm({ ...form, service_name: e.target.value })} />
              </label>
              <label className="block">
                <span className="block text-xs font-medium text-muted mb-1.5">Username / Email (optional)</span>
                <Input maxLength={200} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
              </label>
              <label className="block">
                <span className="block text-xs font-medium text-muted mb-1.5">
                  Password {editing && <span className="text-faint font-normal">(leave blank to keep current)</span>}
                </span>
                <Input
                  type="password"
                  required={!editing}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder={editing ? '••••••••' : ''}
                />
              </label>
              <label className="block">
                <span className="block text-xs font-medium text-muted mb-1.5">Notes / URL (optional)</span>
                <Textarea rows={2} maxLength={2000} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </label>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={saving || !form.service_name.trim() || (!editing && !form.password)}>
                  {saving ? 'Saving…' : editing ? 'Save Changes' : 'Save Credential'}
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
        title="Delete Credential"
        message={`Delete "${deleteTarget?.service_name}"? This cannot be undone.`}
      />
    </Card>
  )
}
