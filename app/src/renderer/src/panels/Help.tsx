import { useEffect, useRef, useState } from 'react'
import { call, set, useStore } from '../store'
import { t, tr } from '../i18n'

// Help panel: "Ask Maya" (the buyer's own AI key answers from the built-in guide) and "Write to the developer"
// (a message, an optional reply email, the log; "What will be sent" shows the exact JSON).
type Turn = { role: 'user' | 'maya'; text: string; send?: boolean }

export function HelpPanel(): React.JSX.Element {
  const prefill = useStore((s) => s.panel.prefill)
  const [tab, setTab] = useState<'maya' | 'dev'>(prefill ? 'dev' : 'maya')
  const [chatText, setChatText] = useState(prefill ?? '')
  // A new prefill (e.g. "Get help" from another error) switches to the developer tab: adjust state during render.
  const [seen, setSeen] = useState(prefill)
  if (prefill !== seen) {
    setSeen(prefill)
    if (prefill) {
      setTab('dev')
      setChatText(prefill)
    }
  }
  return (
    <div className="form help">
      <h2>{t('Help')}</h2>
      <div className="seg">
        <button className={tab === 'maya' ? 'seg-on' : ''} onClick={() => setTab('maya')}>
          {t('Ask Maya')}
        </button>
        <button className={tab === 'dev' ? 'seg-on' : ''} onClick={() => setTab('dev')}>
          {t('Write to the developer')}
        </button>
      </div>
      {tab === 'maya' ? (
        <AskMaya
          onSend={(c) => {
            setChatText(c)
            setTab('dev')
          }}
        />
      ) : (
        <WriteDev chat={chatText} />
      )}
    </div>
  )
}

function AskMaya({ onSend }: { onSend: (chat: string) => void }): React.JSX.Element {
  const current = useStore((s) => s.current)
  const [turns, setTurns] = useState<Turn[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [noKey, setNoKey] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' })
  }, [turns, busy])

  const ask = async (): Promise<void> => {
    const q = text.trim()
    if (!q || busy) return
    const next: Turn[] = [...turns, { role: 'user' as const, text: q }].slice(-20)
    setTurns(next)
    setText('')
    setBusy(true)
    try {
      const r = await window.api.call<{ noKey?: boolean; text?: string }>(
        'help:ask',
        next.map(({ role, text }) => ({ role, text })),
        current ?? undefined
      )
      if (!r.ok)
        setTurns([...next, { role: 'maya', text: tr(r.error) || t('Something went wrong') }])
      else if (r.data?.noKey) setNoKey(true)
      else {
        const raw = String(r.data?.text ?? '')
        const send = /\[SEND\]\s*$/.test(raw)
        const reply: Turn = { role: 'maya', text: raw.replace(/\s*\[SEND\]\s*$/, ''), send }
        setTurns([...next, reply].slice(-20))
      }
    } finally {
      setBusy(false)
    }
  }
  const transcript = (): string =>
    turns.map((x) => `${x.role === 'user' ? 'Me' : 'Maya'}: ${x.text}`).join('\n\n')

  if (noKey) return <Faq onWrite={() => onSend(transcript())} />
  return (
    <>
      <p className="muted small">
        {t(
          'Maya knows the app and sees its state and the last lines of the log. She answers with your own AI key.'
        )}
      </p>
      <div className="help-chat">
        {turns.length === 0 ? (
          <p className="muted small">
            {t('Ask anything about the app: a stuck project, an error, a setting.')}
          </p>
        ) : null}
        {turns.map((x, i) => (
          <div key={i} className={`help-msg help-${x.role}`}>
            {x.role === 'maya' ? <img src="./cats/producer/portrait.webp" alt="" /> : null}
            <div>
              <p>{x.text}</p>
              {x.send ? (
                <button className="btn btn-s btn-acc" onClick={() => onSend(transcript())}>
                  {t('Send this to the developer')}
                </button>
              ) : null}
            </div>
          </div>
        ))}
        {busy ? <p className="muted small">{t('Maya is thinking…')}</p> : null}
        <div ref={end} />
      </div>
      <div className="row-tight">
        <textarea
          rows={2}
          value={text}
          placeholder={t('Your question')}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              void ask()
            }
          }}
        />
        <button className="btn btn-acc" disabled={busy || !text.trim()} onClick={() => void ask()}>
          {t('Ask')}
        </button>
      </div>
      {turns.length ? (
        <a className="small" onClick={() => onSend(transcript())}>
          {t('Write to the developer')}
        </a>
      ) : null}
    </>
  )
}

function Faq({ onWrite }: { onWrite: () => void }): React.JSX.Element {
  const [list, setList] = useState<{ q: string; a: string }[]>([])
  useEffect(() => {
    void window.api.call<{ q: string; a: string }[]>('help:faq').then((r) => r.ok && setList(r.data ?? []))
  }, [])
  return (
    <>
      <p className="muted small">
        {t(
          'Maya needs a working AI key to answer. Add one in Settings → AI providers. Meanwhile, the answers to common questions:'
        )}
      </p>
      {list.map((x) => (
        <details key={x.q} className="issues">
          <summary>{t(x.q)}</summary>
          <p className="small">{t(x.a)}</p>
        </details>
      ))}
      <button className="btn btn-acc" onClick={onWrite}>
        {t('Write to the developer')}
      </button>
    </>
  )
}

function WriteDev({ chat }: { chat: string }): React.JSX.Element {
  const current = useStore((s) => s.current)
  const [message, setMessage] = useState('')
  const [email, setEmail] = useState('')
  const [attachLog, setAttachLog] = useState(true)
  const [preview, setPreview] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle')
  const body = {
    message,
    email,
    attachLog,
    chat: chat || undefined,
    projectId: current ?? undefined
  }
  const len = message.trim().length
  const emailBad = !!email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())

  const send = async (): Promise<void> => {
    setState('sending')
    const r = await window.api.call('support:send', body)
    setState(r.ok ? 'sent' : 'failed')
    if (r.ok) setMessage('')
  }
  if (state === 'sent')
    return <p className="ok">{t('Sent. If you left an email, the developer answers there.')}</p>
  return (
    <>
      <label className="field">
        <span>{t('What happened? ({n}/4000)', { n: len })}</span>
        <textarea
          rows={6}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={t('Describe the problem: what you did, what you expected, what happened.')}
        />
      </label>
      {chat ? <p className="muted small">{t('Your conversation with Maya is attached.')}</p> : null}
      <label className="field">
        <span>{t('Email for a reply (optional)')}</span>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
        {emailBad ? <em className="bad">{t('This email address does not look right.')}</em> : null}
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={attachLog}
          onChange={(e) => setAttachLog(e.target.checked)}
        />{' '}
        {t('Attach the log (no keys, no topics, no files)')}
      </label>
      <details
        className="issues"
        onToggle={(e) =>
          (e.target as HTMLDetailsElement).open &&
          void call<string>('support:preview', body).then((j) =>
            setPreview(JSON.stringify(JSON.parse(j), null, 2))
          )
        }
      >
        <summary>{t('What will be sent')}</summary>
        <pre className="help-preview">{preview}</pre>
      </details>
      {state === 'failed' ? (
        <p className="bad small">{t('Could not send, try again later.')}</p>
      ) : null}
      <div className="row-end">
        <button
          className="btn btn-acc"
          disabled={len < 10 || len > 4000 || emailBad || state === 'sending'}
          onClick={() => void send()}
        >
          {state === 'sending' ? t('Sending…') : t('Send')}
        </button>
      </div>
    </>
  )
}

// "Get help" link next to an error: opens the Help panel.
export function GetHelp(): React.JSX.Element {
  return (
    <a className="get-help" onClick={() => set({ panel: { kind: 'help' } })}>
      {t('Get help')}
    </a>
  )
}
