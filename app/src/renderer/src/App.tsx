import { useEffect } from 'react'
import { useBoot, useStore, refreshBalance } from './store'
import { Office } from './office/Office'
import { Sidebar, ProjectBar, RightPanel, Wizard, Toasts } from './panels/Panels'
import { setLang, t } from './i18n'

export default function App(): React.JSX.Element {
  const { ready, error } = useBoot()
  const settings = useStore((s) => s.settings)
  const meta = useStore((s) => s.meta)
  useEffect(() => {
    const t = setInterval(refreshBalance, 60000)
    return () => clearInterval(t)
  }, [])
  setLang(settings?.uiLang)
  if (error)
    return (
      <div className="boot-err">
        <h2>{t('The app could not start')}</h2>
        <pre>{error}</pre>
        <button className="btn btn-acc" onClick={() => location.reload()}>{t('Try again')}</button>{' '}
        <button className="btn" onClick={() => void window.api.call('logs:open')}>{t('Open the error log')}</button>
      </div>
    )
  if (!ready || !settings) return <div className="loading">The Smartest Cat AI</div>
  if (!settings.onboarded) return (<><Wizard /><Toasts /></>)
  // no licence: the app still opens (free trial video, or to look at it); the main process enforces the limits
  void meta
  return (
    <div className="app">
      <Sidebar />
      <main className="main">
        <ProjectBar />
        <Office />
      </main>
      <RightPanel />
      <Toasts />
    </div>
  )
}
