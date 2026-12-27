import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useToast } from './Toast'

export default function Auth() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const { push } = useToast()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!email || !password) return
    setBusy(true)
    try {
      if (mode === 'signup') {
        const { error } = await supabase.auth.signUp({ email, password })
        if (error) throw error
        push('Account created. Welcome!', 'success')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      }
    } catch (err) {
      push(err instanceof Error ? err.message : 'Authentication failed', 'error')
    } finally {
      setBusy(false)
    }
  }

  const inputCls =
    'w-full bg-panel border border-border rounded-[10px] px-3 py-2.5 text-sm text-text placeholder:text-faint focus:outline-none focus:border-primary/60 transition-colors'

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
          <div className="flex bg-panel border border-border rounded-[10px] p-1 mb-5">
            {(['signin', 'signup'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`flex-1 py-1.5 rounded-[8px] text-sm font-medium transition-colors ${
                  mode === m ? 'bg-primary text-white' : 'text-muted hover:text-text'
                }`}
              >
                {m === 'signin' ? 'Sign In' : 'Sign Up'}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="space-y-4">
            <input
              type="email"
              required
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputCls}
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputCls}
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-[10px] bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-sm font-semibold transition-all hover:-translate-y-px shadow-lg shadow-primary/20"
            >
              {busy ? 'Please wait…' : mode === 'signin' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
