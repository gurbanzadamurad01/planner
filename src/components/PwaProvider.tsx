import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import {
  detectBrowser, getPwaState, initPwa, isIOS, isStandalone, promptInstall, subscribePwa,
  type PwaState,
} from '../lib/pwa'
import { useToast } from './Toast'

interface PwaContextValue {
  pwa: PwaState
  isIOS: boolean
  requestInstall: () => Promise<void>
  openStartupGuide: () => void
}

const PwaCtx = createContext<PwaContextValue>({
  pwa: { canInstall: false, justInstalled: false },
  isIOS: false,
  requestInstall: async () => {},
  openStartupGuide: () => {},
})

export function usePwa() {
  return useContext(PwaCtx)
}

const STARTUP_KEY = 'ltp_startup_prompt_done'

type StartupView = 'ask' | 'guide' | 'ios-hint' | null

function StartupModal({ view, setView }: { view: StartupView; setView: (v: StartupView) => void }) {
  const { push } = useToast()
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    setCopied(false)
  }, [view])

  if (!view) return null

  const close = () => setView(null)

  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      push('URL copied', 'success')
    } catch {
      push('Copy failed — select and copy manually', 'error')
    }
  }

  const browser = detectBrowser()

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={close}>
      <div className="w-full max-w-md bg-surface border border-border rounded-[14px] shadow-2xl" onClick={(e) => e.stopPropagation()}>
        {view === 'ask' && (
          <>
            <div className="px-5 pt-5 pb-2">
              <h3 className="text-base font-semibold">Start LTP Planner automatically?</h3>
              <p className="text-sm text-muted mt-2">
                Would you like LTP Planner to start automatically when your computer turns on?
              </p>
            </div>
            <div className="p-5 pt-3 flex flex-col gap-2">
              <button
                onClick={() => {
                  localStorage.setItem(STARTUP_KEY, 'accepted')
                  setView('guide')
                }}
                className="w-full py-2.5 rounded-[10px] bg-primary hover:bg-primary-hover text-white text-sm font-semibold transition-all hover:-translate-y-px"
              >
                Yes, enable it
              </button>
              <button
                onClick={() => {
                  localStorage.setItem(STARTUP_KEY, 'declined')
                  close()
                }}
                className="w-full py-2.5 rounded-[10px] border border-border text-muted hover:text-text hover:border-border-strong text-sm font-medium transition-colors"
              >
                No, thanks
              </button>
            </div>
          </>
        )}

        {view === 'ios-hint' && (
          <>
            <div className="px-5 pt-5 pb-2">
              <h3 className="text-base font-semibold">Install on iPhone / iPad</h3>
            </div>
            <div className="px-5 pb-5 text-sm text-muted space-y-2">
              <p>Safari doesn't support one-tap installs. To add LTP Planner to your Home Screen:</p>
              <ol className="list-decimal list-inside space-y-1">
                <li>Tap the <strong className="text-text">Share</strong> button in Safari.</li>
                <li>Scroll down and tap <strong className="text-text">Add to Home Screen</strong>.</li>
                <li>Tap <strong className="text-text">Add</strong> in the top-right.</li>
              </ol>
            </div>
            <div className="px-5 pb-5 flex justify-end">
              <button onClick={close} className="px-4 py-2 rounded-[10px] bg-primary hover:bg-primary-hover text-white text-sm font-medium">Got it</button>
            </div>
          </>
        )}

        {view === 'guide' && (
          <>
            <div className="px-5 pt-5 pb-2">
              <h3 className="text-base font-semibold">Enable startup{browser === 'edge' ? ' in Edge' : ' in Chrome'}</h3>
              <p className="text-sm text-muted mt-2">
                Browsers don't allow apps to modify startup settings directly — it takes two quick steps in your browser:
              </p>
            </div>
            <div className="px-5 pb-2 text-sm text-muted space-y-3">
              {browser === 'edge' && (
                <>
                  <p>
                    If Edge showed an install dialog, it may already offer <strong className="text-text">"Auto-start on device login"</strong> — check there first.
                  </p>
                  <ol className="list-decimal list-inside space-y-1.5">
                    <li>
                      Open <code className="text-accent bg-panel px-1.5 py-0.5 rounded">edge://apps</code>{' '}
                      <button onClick={() => copyUrl('edge://apps')} className="ml-1 text-xs text-primary hover:underline">
                        {copied ? 'Copied!' : 'Copy'}
                      </button>
                    </li>
                    <li>Right-click <strong className="text-text">LTP Planner</strong> in the list.</li>
                    <li>Turn on <strong className="text-text">"Start app when you sign in"</strong>.</li>
                  </ol>
                </>
              )}
              {browser === 'chrome' && (
                <ol className="list-decimal list-inside space-y-1.5">
                  <li>
                    Open <code className="text-accent bg-panel px-1.5 py-0.5 rounded">chrome://apps</code>{' '}
                    <button onClick={() => copyUrl('chrome://apps')} className="ml-1 text-xs text-primary hover:underline">
                      {copied ? 'Copied!' : 'Copy'}
                    </button>
                  </li>
                  <li>Right-click <strong className="text-text">LTP Planner</strong> in the list.</li>
                  <li>Turn on <strong className="text-text">"Start app when you sign in"</strong>.</li>
                </ol>
              )}
              {browser === 'other' && (
                <p>
                  Open your browser's apps page (e.g. <code className="text-accent bg-panel px-1.5 py-0.5 rounded">chrome://apps</code> or <code className="text-accent bg-panel px-1.5 py-0.5 rounded">edge://apps</code>),
                  right-click LTP Planner, and enable start-on-login if available.
                </p>
              )}
            </div>
            <div className="px-5 pb-5 flex justify-end">
              <button onClick={close} className="px-4 py-2 rounded-[10px] bg-primary hover:bg-primary-hover text-white text-sm font-medium">Done</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export function PwaProvider({ children }: { children: ReactNode }) {
  const { push } = useToast()
  const [pwa, setPwa] = useState<PwaState>(getPwaState())
  const [startupView, setStartupView] = useState<StartupView>(null)
  const ios = isIOS()

  useEffect(() => initPwa(), [])

  useEffect(() => subscribePwa(() => setPwa(getPwaState())), [])

  // Auto-show the startup prompt once: after appinstalled, or first standalone open.
  useEffect(() => {
    const onInstalled = () => setStartupView('ask')
    window.addEventListener('ltp:appinstalled', onInstalled)
    if (isStandalone() && !localStorage.getItem(STARTUP_KEY)) {
      const t = setTimeout(() => setStartupView('ask'), 800)
      return () => {
        clearTimeout(t)
        window.removeEventListener('ltp:appinstalled', onInstalled)
      }
    }
    return () => window.removeEventListener('ltp:appinstalled', onInstalled)
  }, [])

  const requestInstall = useCallback(async () => {
    const outcome = await promptInstall()
    if (outcome === 'ios') setStartupView('ios-hint')
    else if (outcome === 'unavailable') {
      push('Your browser didn\'t offer an install prompt — use the browser menu → "Install app" instead.', 'info')
    }
  }, [push])

  const openStartupGuide = useCallback(() => {
    setStartupView(localStorage.getItem(STARTUP_KEY) === 'accepted' ? 'guide' : 'ask')
  }, [])

  return (
    <PwaCtx.Provider value={{ pwa, isIOS: ios, requestInstall, openStartupGuide }}>
      {children}
      <StartupModal view={startupView} setView={setStartupView} />
    </PwaCtx.Provider>
  )
}
