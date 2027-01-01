import { useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, supabaseConfigured } from './lib/supabase'
import type { TabId } from './types'
import { ToastProvider } from './components/Toast'
import { PwaProvider } from './components/PwaProvider'
import WelcomeModal from './components/WelcomeModal'
import PlannerLoader from './components/PlannerLoader'
import { clearActivity, isInactive, recordActivity } from './lib/activity'
import Auth from './components/Auth'
import Header from './components/Header'
import TabBar from './components/TabBar'
import ManageTabsModal from './components/ManageTabsModal'
import RemindersSection, { type FiredAlert } from './sections/RemindersSection'
import TasksSection from './sections/TasksSection'
import GoalsSection from './sections/GoalsSection'
import ComputerAnalyzeSection from './sections/ComputerAnalyzeSection'
import PostsSection from './sections/PostsSection'
import DebtsSection from './sections/DebtsSection'
import BackupSection from './sections/BackupSection'
import VocabularySection from './sections/VocabularySection'
import WeeklyReviewSection from './sections/WeeklyReviewSection'
import CredentialsSection from './sections/CredentialsSection'
import { fmtDateTime } from './lib/utils'

const VALID_TABS: TabId[] = ['tasks', 'goals', 'analyze', 'posts', 'debts', 'backup', 'vocab', 'review', 'creds']

function Shell({ session, onSessionExpired, prefsKey }: { session: Session; onSessionExpired: () => void; prefsKey: number }) {
  const [active, setActive] = useState<TabId | 'reminders'>('reminders')
  const [enabled, setEnabled] = useState<TabId[]>([])
  const [uniqueId, setUniqueId] = useState<string | null>(null)
  const [manageOpen, setManageOpen] = useState(false)
  const [alert, setAlert] = useState<FiredAlert | null>(null)

  // 10-day inactivity rule + throttled activity tracking.
  useEffect(() => {
    if (isInactive()) {
      clearActivity()
      supabase.auth.signOut()
      onSessionExpired()
      return
    }
    recordActivity(session.user.id, true)
    const interval = setInterval(() => recordActivity(session.user.id), 60 * 1000)
    const onInteract = () => recordActivity(session.user.id)
    window.addEventListener('click', onInteract)
    window.addEventListener('keydown', onInteract)
    return () => {
      clearInterval(interval)
      window.removeEventListener('click', onInteract)
      window.removeEventListener('keydown', onInteract)
    }
  }, [session.user.id, onSessionExpired])

  useEffect(() => {
    supabase
      .from('user_preferences')
      .select('enabled_tabs, unique_id')
      .eq('user_id', session.user.id)
      .maybeSingle()
      .then(({ data }) => {
        const tabs = (data?.enabled_tabs as TabId[] | null) || []
        setEnabled(tabs.filter((t) => VALID_TABS.includes(t)))
        setUniqueId((data?.unique_id as string | null) || null)
      })
  }, [session.user.id, prefsKey])

  const saveTabs = async (tabs: TabId[]) => {
    setEnabled(tabs)
    await supabase.from('user_preferences').upsert(
      { user_id: session.user.id, enabled_tabs: tabs },
      { onConflict: 'user_id' },
    )
  }

  const signOut = async () => {
    setEnabled([])
    setActive('reminders')
    await supabase.auth.signOut()
  }

  const onAlert = useCallback((a: FiredAlert | null) => setAlert(a), [])

  return (
    <div className="app-shell">
      {alert && (
        <div className="shrink-0 bg-warning/15 border-b border-warning/40 px-4 py-2 flex items-center gap-3">
          <span className="text-warning text-sm font-medium">Reminder due: {alert.title}</span>
          <span className="text-xs text-muted">{fmtDateTime(alert.targetAt)}</span>
          <button onClick={() => setAlert(null)} className="ml-auto text-warning/70 hover:text-warning text-sm px-2">Dismiss</button>
        </div>
      )}
      <Header user={session.user} uniqueId={uniqueId} onSignOut={signOut} />
      <TabBar active={active} enabled={enabled} onChange={setActive} onManage={() => setManageOpen(true)} />
      <main className="app-content">
        <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-6">
          {active === 'reminders' && <RemindersSection onAlert={onAlert} />}
          {active === 'tasks' && enabled.includes('tasks') && <TasksSection />}
          {active === 'goals' && enabled.includes('goals') && <GoalsSection />}
          {active === 'analyze' && enabled.includes('analyze') && <ComputerAnalyzeSection />}
          {active === 'posts' && enabled.includes('posts') && <PostsSection />}
          {active === 'debts' && enabled.includes('debts') && <DebtsSection />}
          {active === 'backup' && enabled.includes('backup') && <BackupSection />}
          {active === 'vocab' && enabled.includes('vocab') && <VocabularySection />}
          {active === 'review' && enabled.includes('review') && <WeeklyReviewSection />}
          {active === 'creds' && enabled.includes('creds') && <CredentialsSection />}
        </div>
      </main>
      <ManageTabsModal open={manageOpen} enabled={enabled} onClose={() => setManageOpen(false)} onSave={saveTabs} />
    </div>
  )
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [authNotice, setAuthNotice] = useState<string | undefined>()
  const [welcome, setWelcome] = useState<{ id: string; userId: string } | null>(null)
  const [prefsKey, setPrefsKey] = useState(0)
  const [splashDone, setSplashDone] = useState(false)
  // 3s minimum only on the first load of a browser tab session.
  const [minElapsed, setMinElapsed] = useState(
    () => sessionStorage.getItem('planner_splash_shown') === '1',
  )

  useEffect(() => {
    if (minElapsed) return
    sessionStorage.setItem('planner_splash_shown', '1')
    const t = setTimeout(() => setMinElapsed(true), 3000)
    return () => clearTimeout(t)
  }, [minElapsed])

  // Fade out (~300ms) once auth/data is ready AND the minimum display time has passed.
  useEffect(() => {
    if (loading || !minElapsed || splashDone) return
    const t = setTimeout(() => setSplashDone(true), 300)
    return () => clearTimeout(t)
  }, [loading, minElapsed, splashDone])
  const handleSessionExpired = useCallback(() => {
    setAuthNotice("It's been over 10 days — please sign in again.")
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s)
      setLoading(false)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  if (!supabaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="bg-surface border border-border rounded-[14px] p-6 max-w-md text-sm text-muted">
          Supabase is not configured. Create <code className="text-accent">.env</code> with{' '}
          <code className="text-accent">VITE_SUPABASE_URL</code> and{' '}
          <code className="text-accent">VITE_SUPABASE_ANON_KEY</code>, then restart the dev server.
        </div>
      </div>
    )
  }

  return (
    <ToastProvider>
      <PwaProvider>
        {session ? (
          <Shell
            session={session}
            onSessionExpired={handleSessionExpired}
            prefsKey={prefsKey}
          />
        ) : (
          <Auth
            notice={authNotice}
            onSignedUp={(id, userId) => {
              setWelcome({ id, userId })
              setAuthNotice(undefined)
            }}
          />
        )}
        {welcome && (
          <WelcomeModal
            uniqueId={welcome.id}
            userId={welcome.userId}
            onSaved={() => setPrefsKey((k) => k + 1)}
            onClose={() => setWelcome(null)}
          />
        )}
        {!splashDone && (
          <div
            className={`fixed inset-0 z-[200] flex items-center justify-center bg-bg transition-opacity duration-300 ${
              loading || !minElapsed ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            <PlannerLoader />
          </div>
        )}
      </PwaProvider>
    </ToastProvider>
  )
}
