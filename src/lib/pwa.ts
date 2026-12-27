// PWA helpers: install prompt capture, display-mode and iOS detection.

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export interface PwaState {
  canInstall: boolean
  justInstalled: boolean
}

type Listener = () => void

let deferredPrompt: BeforeInstallPromptEvent | null = null
let state: PwaState = { canInstall: false, justInstalled: false }
const listeners = new Set<Listener>()

function emit() {
  listeners.forEach((l) => l())
}

export function getPwaState(): PwaState {
  return state
}

export function subscribePwa(l: Listener): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function initPwa(): () => void {
  const onBeforeInstall = (e: Event) => {
    e.preventDefault()
    deferredPrompt = e as BeforeInstallPromptEvent
    state = { ...state, canInstall: true }
    emit()
  }
  const onInstalled = () => {
    deferredPrompt = null
    state = { canInstall: false, justInstalled: true }
    emit()
    window.dispatchEvent(new Event('ltp:appinstalled'))
  }
  window.addEventListener('beforeinstallprompt', onBeforeInstall)
  window.addEventListener('appinstalled', onInstalled)
  return () => {
    window.removeEventListener('beforeinstallprompt', onBeforeInstall)
    window.removeEventListener('appinstalled', onInstalled)
  }
}

export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'ios' | 'unavailable'> {
  if (isIOS() || !('serviceWorker' in navigator)) {
    // iOS has no beforeinstallprompt — caller shows the manual guide
    if (isIOS()) return 'ios'
    return 'unavailable'
  }
  if (!deferredPrompt) return 'unavailable'
  await deferredPrompt.prompt()
  const { outcome } = await deferredPrompt.userChoice
  deferredPrompt = null
  state = { ...state, canInstall: false }
  emit()
  return outcome
}

export function isIOS(): boolean {
  const ua = navigator.userAgent
  return /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

export function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  )
}

export function detectBrowser(): 'edge' | 'chrome' | 'other' {
  const ua = navigator.userAgent
  if (/Edg\//.test(ua)) return 'edge'
  if (/Chrome\//.test(ua) || /Chromium\//.test(ua)) return 'chrome'
  return 'other'
}
