// Review extras (paid licence only): lock a block so nothing changes it, or redo one block or scene with an instruction.
import { useState } from 'react'
import type { Project } from '../../../shared/types'
import { call } from '../store'
import { t } from '../i18n'

export function LockButton({ p, blockId }: { p: Project; blockId: string }): React.JSX.Element {
  const on = !!p.locked?.includes(blockId)
  return (
    <button className={`lock-btn ${on ? 'lock-on' : ''}`} title={on ? t('Locked: no redo or review changes it. Click to unlock.') : t('Lock this scene so no redo or review changes it')} onClick={() => void call('project:lock', p.id, blockId, !on).catch(() => undefined)}>
      {on ? '🔒' : '🔓'}
    </button>
  )
}

// A small "Redo with words" field. onRun gets the instruction; the box shows "working…" until it finishes.
export function RedoBox({ placeholder, disabled, onRun }: { placeholder: string; disabled?: boolean; onRun: (text: string) => Promise<void> }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  if (!open) return <a className={`redo-link ${disabled ? 'redo-off' : ''}`} onClick={() => !disabled && setOpen(true)}>{t('Redo with words')}</a>
  const run = async (): Promise<void> => {
    if (!text.trim() || busy) return
    setBusy(true)
    try {
      await onRun(text.trim())
      setText('')
      setOpen(false)
    } catch {
      // the error toast is already shown by call()
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="redo-row">
      <input autoFocus value={text} placeholder={placeholder} maxLength={400} disabled={busy} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void run(); if (e.key === 'Escape') setOpen(false) }} />
      <button className="btn btn-s" disabled={busy || !text.trim()} onClick={() => void run()}>{busy ? t('working…') : t('Redo')}</button>
    </div>
  )
}
