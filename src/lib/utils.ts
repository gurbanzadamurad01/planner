import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function fmtDateTime(ts: number): string {
  return new Date(ts).toLocaleString(undefined, {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return 'Not scheduled yet'
  const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso)
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

export function fmtCreated(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

export function relativeDue(targetAt: number, now = Date.now()): { text: string; tone: 'overdue' | 'soon' | 'normal' } {
  const diff = targetAt - now
  const abs = Math.abs(diff)
  const fmt = (ms: number) => {
    const m = Math.floor(ms / 60000)
    if (m < 60) return `${m}m`
    const h = Math.floor(m / 60)
    if (h < 24) return `${h}h`
    const d = Math.floor(h / 24)
    if (d < 30) return `${d}d`
    const mo = Math.floor(d / 30)
    if (mo < 12) return `${mo}mo`
    return `${Math.floor(mo / 12)}y`
  }
  if (diff < 0) return { text: `Overdue ${fmt(abs)} ago`, tone: 'overdue' }
  if (diff < 24 * 3600 * 1000) return { text: diff < 3600 * 1000 ? `Due in ${fmt(diff)}` : 'Due soon', tone: 'soon' }
  return { text: `Due in ${fmt(diff)}`, tone: 'normal' }
}

export function addMonthsClamped(date: Date, months: number): Date {
  const d = new Date(date)
  const day = d.getDate()
  d.setMonth(d.getMonth() + months)
  if (d.getDate() !== day) d.setDate(0)
  return d
}

export function nextYearlyOccurrence(month: number, day: number, hours: number, minutes: number, from = new Date()): number {
  let year = from.getFullYear()
  let candidate = new Date(year, month - 1, day, hours, minutes)
  if (candidate.getTime() <= from.getTime()) {
    year += 1
    candidate = new Date(year, month - 1, day, hours, minutes)
  }
  // handle Feb 29 on non-leap years
  if (candidate.getMonth() !== month - 1) {
    candidate = new Date(year, month - 1, 0, hours, minutes)
  }
  return candidate.getTime()
}

export function toLocalInputValue(ts: number): string {
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const CHIP_TONES = [
  'bg-sky-400/15 text-sky-300 border-sky-400/30',
  'bg-emerald-400/15 text-emerald-300 border-emerald-400/30',
  'bg-amber-400/15 text-amber-300 border-amber-400/30',
  'bg-rose-400/15 text-rose-300 border-rose-400/30',
  'bg-violet-400/15 text-violet-300 border-violet-400/30',
  'bg-teal-400/15 text-teal-300 border-teal-400/30',
]

export function chipTone(key: string): string {
  let h = 0
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0
  return CHIP_TONES[h % CHIP_TONES.length]
}

export function csvEscape(v: string): string {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}
