import { useState } from 'react'
import { useToast } from './Toast'

export default function WelcomeModal({ uniqueId, onClose }: { uniqueId: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false)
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

  return (
    <div className="fixed inset-0 z-[96] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-sm bg-surface border border-border rounded-[14px] shadow-2xl p-6 text-center">
        <div className="w-12 h-12 mx-auto rounded-[12px] bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white font-bold text-xl mb-4">
          LP
        </div>
        <h2 className="text-lg font-semibold">Welcome to LTP Planner</h2>
        <p className="text-sm text-muted mt-1">Your account is ready. Save this Unique ID — you'll need it to sign in:</p>

        <div className="mt-4 bg-panel border border-border rounded-[10px] px-4 py-3">
          <div className="font-mono text-lg font-bold tracking-widest text-accent">{uniqueId}</div>
        </div>

        <button
          onClick={copy}
          className={`mt-3 w-full py-2.5 rounded-[10px] text-sm font-semibold transition-all ${
            copied ? 'bg-success/20 text-success border border-success/40' : 'bg-primary hover:bg-primary-hover text-white'
          }`}
        >
          {copied ? 'Copied!' : 'Copy ID'}
        </button>

        <p className="text-[11px] text-faint mt-3">
          You can also find it anytime in the header — click it to reveal.
        </p>

        <button
          onClick={onClose}
          className="mt-4 w-full py-2.5 rounded-[10px] border border-border text-muted hover:text-text hover:border-border-strong text-sm font-medium transition-colors"
        >
          Go to Dashboard
        </button>
      </div>
    </div>
  )
}
