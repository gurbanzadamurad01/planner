import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { generateUniqueId, sha256hex } from '../lib/uniqueId'
import { recordActivity } from '../lib/activity'
import { useToast } from './Toast'

type Mode = 'signin' | 'signup'
type CredType = 'unique' | 'password'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Auth({ notice, onSignedUp }: { notice?: string; onSignedUp?: (id: string) => void }) {
  const [mode, setMode] = useState<Mode>('signin')
  const [step, setStep] = useState<'email' | 'credentials'>('email')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [uniqueId, setUniqueId] = useState('')
  const [credType, setCredType] = useState<CredType>('unique')
  const [busy, setBusy] = useState(false)
  const { push } = useToast()

  const inputCls =
    'w-full bg-panel border border-border rounded-[10px] px-3 py-2.5 text-sm text-text placeholder:text-faint focus:outline-none focus:border-primary/60 transition-colors'

  const switchMode = (m: Mode) => {
    setMode(m)
    setStep('email')
    setPassword('')
    setUniqueId('')
  }

  // ---------- Sign In ----------
  const continueEmail = (e: FormEvent) => {
    e.preventDefault()
    if (!EMAIL_RE.test(email.trim())) {
      push('Please enter a valid email address', 'error')
      return
    }
    setStep('credentials')
  }

  const signIn = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      if (credType === 'password') {
        const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
        recordActivity(data.user?.id, true)
      } else {
        const url = import.meta.env.VITE_SUPABASE_URL as string
        const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string
        const res = await fetch(`${url}/functions/v1/verify-login`, {
          method: 'POST',
          headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ email: email.trim(), unique_id: uniqueId.trim() }),
        })
        const body = await res.json().catch(() => ({}))
        if (!res.ok || !body.token_hash) {
          throw new Error(body.error === 'Invalid email or Unique ID' ? 'Invalid email or Unique ID' : 'Unique ID sign-in is unavailable right now')
        }
        const { data, error } = await supabase.auth.verifyOtp({ token_hash: body.token_hash, type: 'magiclink' })
        if (error) throw error
        recordActivity(data.user?.id, true)
      }
    } catch (err) {
      push(err instanceof Error ? err.message : 'Sign in failed', 'error')
    } finally {
      setBusy(false)
    }
  }

  // ---------- Sign Up ----------
  const signUp = async (e: FormEvent) => {
    e.preventDefault()
    const em = email.trim()
    if (!EMAIL_RE.test(em)) {
      push('Please enter a valid email address', 'error')
      return
    }
    if (password.length < 6) {
      push('Password must be at least 6 characters', 'error')
      return
    }
    setBusy(true)
    try {
      const { data, error } = await supabase.auth.signUp({ email: em, password })
      if (error) throw error
      if (!data.session || !data.user) {
        push('Account created — check your email to confirm, then sign in.', 'info')
        switchMode('signin')
        return
      }

      // Generate a unique ID and store it (with hash + activity) in user_preferences.
      const uid = await provisionUniqueId(data.user.id)
      recordActivity(data.user.id, true)
      onSignedUp?.(uid)
    } catch (err) {
      push(err instanceof Error ? err.message : 'Sign up failed', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-3 mb-8 justify-center">
          <div className="w-11 h-11 rounded-[12px] bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white font-bold text-lg shadow-lg shadow-primary/20">
            LP
          </div>
          <div>
            <div className="font-semibold text-lg leading-tight">LTP Planner</div>
            <div className="text-xs text-muted">Schedule reminders and get native desktop notifications.</div>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-[14px] p-6 shadow-2xl">
          {notice && (
            <div className="mb-4 px-3 py-2.5 rounded-[10px] bg-warning/10 border border-warning/40 text-warning text-xs">
              {notice}
            </div>
          )}
          <div className="flex bg-panel border border-border rounded-[10px] p-1 mb-5">
            {(['signin', 'signup'] as Mode[]).map((m) => (
              <button
                key={m}
                onClick={() => switchMode(m)}
                className={`flex-1 py-1.5 rounded-[8px] text-sm font-medium transition-colors ${
                  mode === m ? 'bg-primary text-white' : 'text-muted hover:text-text'
                }`}
              >
                {m === 'signin' ? 'Sign In' : 'Sign Up'}
              </button>
            ))}
          </div>

          {mode === 'signup' ? (
            <form onSubmit={signUp} className="space-y-4">
              <input type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
              <input type="password" required minLength={6} placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
              <button type="submit" disabled={busy} className="w-full py-2.5 rounded-[10px] bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-sm font-semibold transition-all hover:-translate-y-px">
                {busy ? 'Please wait…' : 'Create Account'}
              </button>
              <p className="text-[11px] text-faint text-center">A Unique ID will be generated for you after signup.</p>
            </form>
          ) : step === 'email' ? (
            <form onSubmit={continueEmail} className="space-y-4">
              <input type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} autoFocus />
              <button type="submit" disabled={busy} className="w-full py-2.5 rounded-[10px] bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-sm font-semibold transition-all hover:-translate-y-px">
                Continue
              </button>
              <p className="text-xs text-center text-muted">
                New here?{' '}
                <button type="button" onClick={() => switchMode('signup')} className="text-primary hover:underline">Sign up</button>
              </p>
            </form>
          ) : (
            <form onSubmit={signIn} className="space-y-4">
              <div className="flex items-center justify-between bg-panel border border-border rounded-[10px] px-3 py-2">
                <span className="text-sm text-text truncate">{email.trim()}</span>
                <button type="button" onClick={() => setStep('email')} className="text-xs text-primary hover:underline shrink-0 ml-2">
                  Change email
                </button>
              </div>

              {credType === 'unique' ? (
                <input
                  required
                  placeholder="Unique ID (e.g. LTP-XXXX-XXXX)"
                  value={uniqueId}
                  onChange={(e) => setUniqueId(e.target.value.toUpperCase())}
                  className={`${inputCls} font-mono tracking-wide`}
                  autoFocus
                />
              ) : (
                <input
                  type="password"
                  required
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={inputCls}
                  autoFocus
                />
              )}

              <button type="submit" disabled={busy || (credType === 'unique' && !uniqueId.trim()) || (credType === 'password' && !password)} className="w-full py-2.5 rounded-[10px] bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-sm font-semibold transition-all hover:-translate-y-px">
                {busy ? 'Please wait…' : 'Sign In'}
              </button>

              <p className="text-xs text-center">
                <button
                  type="button"
                  onClick={() => {
                    setCredType(credType === 'unique' ? 'password' : 'unique')
                    setPassword('')
                    setUniqueId('')
                  }}
                  className="text-muted hover:text-primary transition-colors"
                >
                  {credType === 'unique' ? 'Use password instead' : 'Use Unique ID instead'}
                </button>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

// Generates LTP-XXXX-XXXX IDs until one is free, then stores id + sha256 hash + last_active_at.
async function provisionUniqueId(userId: string): Promise<string> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const uid = generateUniqueId()
    const hash = await sha256hex(uid)
    const { error } = await supabase.from('user_preferences').upsert(
      {
        user_id: userId,
        unique_id: uid,
        unique_id_hash: hash,
        last_active_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    )
    if (!error) return uid
    if (error.code !== '23505') throw new Error(error.message)
    // unique_id collision — retry with a fresh ID
  }
  throw new Error('Could not allocate a Unique ID — please try again')
}
