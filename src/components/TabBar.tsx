import { TAB_DEFS, type TabId } from '../types'

export default function TabBar({
  active, enabled, onChange, onManage,
}: {
  active: TabId | 'reminders'
  enabled: TabId[]
  onChange: (t: TabId | 'reminders') => void
  onManage: () => void
}) {
  const tabs: { id: TabId | 'reminders'; label: string }[] = [
    { id: 'reminders', label: 'Reminders' },
    ...TAB_DEFS.filter((t) => enabled.includes(t.id)),
  ]

  return (
    <div className="shrink-0 border-b border-border bg-surface/60">
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6">
        <div className="flex items-center gap-2 py-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => onChange(t.id)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                active === t.id
                  ? 'bg-primary text-white shadow-md shadow-primary/25'
                  : 'text-muted hover:text-text hover:bg-panel'
              }`}
            >
              {t.label}
            </button>
          ))}
          <button
            onClick={onManage}
            title="Manage tabs"
            className="w-8 h-8 rounded-full border border-dashed border-border-strong text-muted hover:text-text hover:border-primary hover:bg-panel transition-colors flex items-center justify-center text-lg leading-none shrink-0"
          >
            +
          </button>
        </div>
      </div>
    </div>
  )
}
