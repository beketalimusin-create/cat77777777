import { app } from 'electron'
import { autoUpdater } from 'electron-updater'
import type { EngineEvent } from '../shared/types'
import { UPDATE_URL } from './config'

// Auto-update from a plain web folder (the R2 bucket served by the licence server, see SELLING.md section 5).
// The folder holds what `npm run build:win` writes to dist/: latest.yml, SmartestCatAI-Setup-x.y.z.exe and its
// .blockmap. Empty updateUrl in resources/release.json = updates off (developer builds).
//
// Automatic: a check 8 s after start and every 3 hours; a new version downloads in the background and installs by
// itself when the app is closed (or at once with "Restart to update"). Settings → Licence has "Check for updates".
export type UpdateState = { status: 'off' | 'idle' | 'checking' | 'latest' | 'downloading' | 'ready' | 'error'; version?: string; progress?: number }
let state: UpdateState = { status: 'off' }
let emit: (e: EngineEvent) => void = () => {}
let manual = false // the user pressed "Check for updates": say "latest" or the error instead of staying quiet

const push = (s: UpdateState): void => {
  state = s
  emit({ type: 'update', ...s })
}

export function updateState(): UpdateState {
  return state
}

export function initUpdater(send: (e: EngineEvent) => void): void {
  emit = send
  if (!app.isPackaged || !UPDATE_URL) return
  autoUpdater.setFeedURL({ provider: 'generic', url: UPDATE_URL.replace(/\/$/, '') })
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.on('checking-for-update', () => state.status !== 'downloading' && state.status !== 'ready' && push({ status: 'checking' }))
  autoUpdater.on('update-not-available', () => {
    push({ status: manual ? 'latest' : 'idle' })
    manual = false
  })
  autoUpdater.on('update-available', (i) => push({ status: 'downloading', version: i.version, progress: 0 }))
  autoUpdater.on('download-progress', (p) => push({ status: 'downloading', version: state.version, progress: p.percent / 100 }))
  autoUpdater.on('update-downloaded', (i) => push({ status: 'ready', version: i.version }))
  autoUpdater.on('error', () => {
    if (state.status !== 'ready') push({ status: manual ? 'error' : 'idle' })
    manual = false
  })
  push({ status: 'idle' })
  const check = (): void => void autoUpdater.checkForUpdates().catch(() => {})
  setTimeout(check, 8000)
  setInterval(check, 3 * 3600 * 1000)
}

// "Check for updates" in Settings. A download in progress or a ready update is kept as it is.
export function checkForUpdates(): UpdateState {
  if (state.status === 'off' || state.status === 'downloading' || state.status === 'ready' || state.status === 'checking') return state
  manual = true
  push({ status: 'checking' })
  void autoUpdater.checkForUpdates().catch(() => {
    if (state.status === 'checking') push({ status: 'error' })
    manual = false
  })
  return state
}

export function installUpdate(): void {
  if (state.status === 'ready') autoUpdater.quitAndInstall(false, true)
}
