import { TAB_DEFS, type TabId } from '../types'
import { Modal } from './ui'

export default function ManageTabsModal({
  open, enabled, onClose, onSave,
}: {
  open: boolean
  enabled: TabId[]
  onClose: () => void
  onSave: (tabs: TabId[]) => void
}) {
  const toggle = (id: TabId) => {
    onSave(enabled.includes(id) ? enabled.filter((t) => t !== id) : [...enabled, id])
  }

  return (
    <Modal open={open} onClose={onClose} title="Manage Tabs">
      <p className="text-sm text-muted mb-4">
        Choose which sections appear in the tab bar. Reminders is always shown. Hiding a tab never deletes its data.
      </p>
      <div className="space-y-2">
        <div className="flex items-center justify-between px-3 py-2.5 rounded-[10px] bg-panel border border-border">
          <span className="text-sm font-medium">Reminders</span>
          <span className="text-xs text-faint">Always on</span>
        </div>
        {TAB_DEFS.map((t) => {
          const on = enabled.includes(t.id)
          return (
            <button
              key={t.id}
              onClick={() => toggle(t.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-[10px] border transition-colors text-left ${
                on ? 'bg-primary/10 border-primary/40' : 'bg-panel border-border hover:border-border-strong'
              }`}
            >
              <span className="text-sm">{t.label}</span>
              <span
                className={`w-9 h-5 rounded-full relative transition-colors ${on ? 'bg-primary' : 'bg-border-strong'}`}
              >
                <span
                  className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${on ? 'left-[18px]' : 'left-0.5'}`}
                />
              </span>
            </button>
          )
        })}
      </div>
      <div className="flex justify-end mt-5">
        <button
          onClick={onClose}
          className="px-4 py-2 rounded-[10px] bg-primary hover:bg-primary-hover text-white text-sm font-medium transition-colors"
        >
          Done
        </button>
      </div>
    </Modal>
  )
}
