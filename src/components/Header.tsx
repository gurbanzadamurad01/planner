import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { csvEscape } from '../lib/utils'
import type { User } from '@supabase/supabase-js'
import { useToast } from './Toast'

export type PermState = 'granted' | 'denied' | 'default' | 'unsupported'

export default function Header({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const [perm, setPerm] = useState<PermState>('default')
  const { push } = useToast()

  useEffect(() => {
    if (!('Notification' in window)) {
      setPerm('unsupported')
      return
    }
    const update = () => setPerm(Notification.permission as PermState)
    update()
    const t = setInterval(update, 3000)
    return () => clearInterval(t)
  }, [])

  const exportCsv = async () => {
    try {
      const { data, error } = await supabase
        .from('reminders')
        .select('id,title,description,target_at,notified,created_at')
        .order('target_at', { ascending: true })
      if (error) throw error
      const rows = (data || []).map((r) => [
        r.id,
        r.title || '',
        r.description || '',
        new Date(r.target_at).toISOString(),
        r.notified ? 'Done' : 'Pending',
        r.created_at,
      ])
      const csv =
        '﻿' +
        ['ID,Title,Description,Target Date,Status,Created Date', ...rows.map((r) => r.map(csvEscape).join(','))].join('\n')
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      const d = new Date()
      const pad = (n: number) => String(n).padStart(2, '0')
      a.href = url
      a.download = `planner-export-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.csv`
      a.click()
      URL.revokeObjectURL(url)
      push('Reminders exported', 'success')
    } catch {
      push('Export failed', 'error')
    }
  }

  const permMeta: Record<PermState, { label: string; cls: string }> = {
    granted: { label: 'Notifications on', cls: 'bg-success/15 text-success border-success/40' },
    denied: { label: 'Notifications blocked', cls: 'bg-danger/15 text-danger border-danger/40' },
    default: { label: 'Notifications unknown', cls: 'bg-warning/15 text-warning border-warning/40' },
    unsupported: { label: 'No notification support', cls: 'bg-warning/15 text-warning border-warning/40' },
  }
  const pm = permMeta[perm]

  return (
    <header className="shrink-0 border-b border-border bg-surface/80 backdrop-blur px-4 sm:px-6 py-3">
      <div className="max-w-[1100px] mx-auto flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-[10px] bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white font-bold shadow-md shadow-primary/20 shrink-0">
            LP
          </div>
          <div className="min-w-0">
            <div className="font-semibold leading-tight">LTP Planner</div>
            <div className="text-[11px] text-muted truncate hidden sm:block">
              Schedule reminders and get native desktop notifications.
            </div>
          </div>
        </div>

        <div className="ml-auto flex items-center gap-2 flex-wrap">
          <span className={`hidden md:inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full border ${pm.cls}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${perm === 'granted' ? 'bg-success' : perm === 'denied' ? 'bg-danger' : 'bg-warning'}`} />
            {pm.label}
          </span>
          <button
            onClick={exportCsv}
            className="px-3 py-1.5 rounded-[10px] border border-border text-sm text-muted hover:text-text hover:border-border-strong transition-all hover:-translate-y-px"
          >
            Export CSV
          </button>
          <div className="hidden sm:block text-xs text-faint max-w-[180px] truncate" title={user.email}>
            {user.email}
          </div>
          <button
            onClick={onSignOut}
            className="px-3 py-1.5 rounded-[10px] bg-panel border border-border text-sm text-muted hover:text-text hover:border-border-strong transition-all hover:-translate-y-px"
          >
            Sign Out
          </button>
        </div>
      </div>
    </header>
  )
}
