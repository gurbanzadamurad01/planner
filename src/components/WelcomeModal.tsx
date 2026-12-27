import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { generateUniqueId, sha256hex } from '../lib/uniqueId'
import { recordActivity } from '../lib/activity'
import { useToast } from './Toast'

export default function WelcomeModal({
  uniqueId: initialId,
  userId,
  onClose,
  onSaved,
}: {
  uniqueId: string
  userId: string
  onClose: () => void
  onSaved: () => void
}) {
  const [uniqueId, setUniqueId] = useState(initialId)
  const [copied, setCopied] = useState(false)
  const [saving, setSaving] = useState(false)
  const { push } = useToast()

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(uniqueId)
      setCopied(true)
      push('Unique ID copied', 'success')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      push('Copy failed', 'error')
    }
  }

  const saveAndContinue = async () => {
    setSaving(true)
    try {
      // Make sure the client holds the active session before writing.
      const { data: sess, error: sessErr } = await supabase.auth.getSession()
      if (sessErr) throw sessErr
      if (!sess.session || sess.session.user.id !== userId) {
        throw new Error('No active session — please sign in again.')
      }

      // Retry on the (astronomically rare) unique_id collision with a fresh ID.
      let lastError: { message: string; code?: string } | null = null
      for (let attempt = 0; attempt < 5; attempt++) {
        const uid = attempt === 0 ? uniqueId : generateUniqueId()
        const hash = await sha256hex(uid)

        // Keep existing enabled_tabs if a preferences row already exists.
        const { data: existing } = await supabase
          .from('user_preferences')
          .select('user_id')
          .eq('user_id', userId)
          .maybeSingle()

        const payload: Record<string, unknown> = {
          user_id: userId,
          unique_id: uid,
          unique_id_hash: hash,
          last_active_at: new Date().toISOString(),
        }
        if (!existing) payload.enabled_tabs = []

        const { error } = await supabase
          .from('user_preferences')
          .upsert(payload, { onConflict: 'user_id' })

        if (!error) {
          setUniqueId(uid)
          recordActivity(userId, true)
          onSaved()
          onClose()
          return
        }
        console.error('user_preferences upsert failed', error)
        lastError = error
        if (error.code !== '23505') break
        setUniqueId(uid) // show the regenerated ID if we loop again
      }
      throw new Error(lastError?.message || 'Failed to save Unique ID')
    } catch (err) {
      console.error('welcome save failed', err)
      push(err instanceof Error ? err.message : 'Failed to save Unique ID', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[96] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-sm bg-surface border border-border rounded-[14px] shadow-2xl p-6 text-center">
        <div className="w-12 h-12 mx-auto rounded-[12px] bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white font-bold text-xl mb-4">
          LP
        </div>
        <h2 className="text-lg font-semibold">Your Unique ID</h2>
        <p className="text-sm text-muted mt-1">Save this ID — you'll need it to sign in:</p>

        <div className="mt-4 bg-panel border border-border rounded-[10px] px-4 py-3">
          <div className="font-mono text-lg font-bold tracking-widest text-accent">{uniqueId}</div>
        </div>

        <button
          onClick={copy}
          className={`mt-3 w-full py-2.5 rounded-[10px] text-sm font-semibold transition-all ${
            copied ? 'bg-success/20 text-success border border-success/40' : 'bg-panel border border-border text-muted hover:text-text hover:border-border-strong'
          }`}
        >
          {copied ? 'Copied!' : 'Copy ID'}
        </button>

        <p className="text-[11px] text-faint mt-3">
          You can also find it anytime in the header — click it to reveal.
        </p>

        <button
          onClick={saveAndContinue}
          disabled={saving}
          className="mt-4 w-full py-2.5 rounded-[10px] bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-sm font-semibold transition-all hover:-translate-y-px"
        >
          {saving ? 'Saving…' : 'Next'}
        </button>
      </div>
    </div>
  )
}
