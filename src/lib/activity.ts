import { supabase } from './supabase'

const LS_KEY = 'ltp_last_active'
const TEN_DAYS = 10 * 24 * 60 * 60 * 1000
const DB_THROTTLE = 5 * 60 * 1000
let lastDbWrite = 0

export function recordActivity(userId?: string, force = false) {
  const now = Date.now()
  localStorage.setItem(LS_KEY, String(now))
  if (userId && (force || now - lastDbWrite > DB_THROTTLE)) {
    lastDbWrite = now
    supabase
      .from('user_preferences')
      .upsert(
        { user_id: userId, last_active_at: new Date(now).toISOString() },
        { onConflict: 'user_id' },
      )
      .then(() => {})
  }
}

export function isInactive(): boolean {
  const last = Number(localStorage.getItem(LS_KEY) || 0)
  return last > 0 && Date.now() - last > TEN_DAYS
}

export function clearActivity() {
  localStorage.removeItem(LS_KEY)
}
