import type { ReactNode } from 'react'

export function Modal({
  open, onClose, title, children, wide,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  wide?: boolean
}) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className={`w-full ${wide ? 'max-w-2xl' : 'max-w-md'} bg-surface border border-border rounded-[14px] shadow-2xl max-h-[85vh] overflow-y-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h3 className="text-base font-semibold">{title}</h3>
          <button onClick={onClose} className="text-faint hover:text-text transition-colors text-lg leading-none px-1">&times;</button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

export function ConfirmModal({
  open, onClose, onConfirm, title, message, confirmLabel = 'Delete', busy,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  message: string
  confirmLabel?: string
  busy?: boolean
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="text-muted text-sm mb-5">{message}</p>
      <div className="flex justify-end gap-2">
        <button onClick={onClose} className="px-4 py-2 rounded-[10px] border border-border text-muted hover:text-text hover:border-border-strong transition-colors text-sm">
          Cancel
        </button>
        <button
          onClick={onConfirm}
          disabled={busy}
          className="px-4 py-2 rounded-[10px] bg-danger hover:bg-danger/85 disabled:opacity-50 text-white text-sm font-medium transition-colors"
        >
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </Modal>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-muted mb-1.5">{label}</span>
      {children}
    </label>
  )
}

export const inputCls =
  'w-full bg-panel border border-border rounded-[10px] px-3 py-2 text-sm text-text placeholder:text-faint focus:outline-none focus:border-primary/60 transition-colors'

export function EmptyState({ text }: { text: string }) {
  return (
    <div className="py-10 text-center text-sm text-faint border border-dashed border-border rounded-[10px]">
      {text}
    </div>
  )
}

export function Spinner() {
  return <span className="inline-block w-4 h-4 border-2 border-border-strong border-t-primary rounded-full animate-spin align-middle" />
}
