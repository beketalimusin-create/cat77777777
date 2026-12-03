import { app, BrowserWindow, dialog } from 'electron'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { LICENSE_ENDPOINT } from './config'
import { logDir, log } from './log'
import { buildReport, capHelp, fingerprint, nextConsentAction, redact, shouldSend, validEmail, validMessage, withChat, type Report } from './report'
import { errorReports, installId, licenseState, markReportSent, modelFor, publicSettings, reportsSent, storedSecrets, update } from './settings'
import { FriendlyError, chat, isFreeModel, missingProviders } from './ai'
import { AGENTS } from './agents'
import { FREE_FALLBACKS } from './presets'
import { GUIDE } from './guide'

// Support: "Write to the developer", automatic error reports (after one question) and the context Maya gets in the
// Help panel. Reports go to the licence worker (POST /support), which stores them, opens a GitHub issue and pings
// the developer in Telegram. Everything passes through report.ts buildReport(): keys, licence keys, the Windows user
// name and e-mail addresses are removed. Project files, the topic and the script are never read here.

let getWin: () => BrowserWindow | null = () => null
export const initSupport = (w: () => BrowserWindow | null): void => {
  getWin = w
}

export function logTail(lines: number): string {
  try {
    const text = fs.readFileSync(path.join(logDir(), 'app.log'), 'utf8')
    return redact(text.split('\n').slice(-lines - 1).join('\n'), undefined, storedSecrets())
  } catch {
    return ''
  }
}

function base(): Pick<Report, 'install' | 'version' | 'os' | 'lang' | 'licence' | 'secrets'> {
  const st = licenseState().status
  return { install: installId(), version: app.getVersion(), os: `Windows ${os.release()}`, lang: publicSettings().uiLang, licence: st === 'valid' || st === 'dev' ? 'paid' : 'trial', secrets: storedSecrets() }
}

// POST the report; false on any failure (no internet, worker down, rate limit). Never throws.
export async function sendReport(json: string): Promise<boolean> {
  if (!LICENSE_ENDPOINT) return false
  try {
    const r = await fetch(LICENSE_ENDPOINT.replace(/\/$/, '') + '/support', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: json, signal: AbortSignal.timeout(20000) })
    return r.ok
  } catch {
    return false
  }
}

export interface DevMessage { message: string; email: string; attachLog: boolean; stage?: string; error?: string; chat?: string }

// The exact JSON "Write to the developer" sends (shown in "What will be sent").
export function messageJson(m: DevMessage): string {
  return buildReport({
    ...base(), kind: 'message', message: withChat(String(m.message ?? ''), String(m.chat ?? '')), email: String(m.email ?? '').trim() || undefined,
    stage: m.stage || undefined, error: m.error ? String(m.error).slice(0, 2000) : undefined, log: m.attachLog ? logTail(300) : undefined,
  })
}

export async function sendMessage(m: DevMessage): Promise<true> {
  if (!validMessage(m.message)) throw new FriendlyError('Write at least 10 characters (at most 4000).')
  if (String(m.email ?? '').trim() && !validEmail(m.email)) throw new FriendlyError('This email address does not look right.')
  if (!(await sendReport(messageJson(m)))) throw new FriendlyError('Could not send, try again later.')
  return true
}

// Error reports: the buyer is asked once (main window dialog); the answer is saved. While the question is open,
// other errors are dropped. The same error (fingerprint) goes out at most once a day.
let asking = false
const COPY: Record<string, { q: string; d: string; yes: string; no: string }> = {
  en: { q: 'Something went wrong. Send error reports to the developer automatically?', d: 'They contain the error, the app version and the log, without your keys, topics or files. You can turn this off in Settings.', yes: 'Yes, send', no: 'No' },
  ru: { q: 'Что-то пошло не так. Отправлять отчёты об ошибках разработчику автоматически?', d: 'В них ошибка, версия программы и журнал, без ваших ключей, тем и файлов. Это можно выключить в настройках.', yes: 'Да, отправлять', no: 'Нет' },
}

export async function reportError(stage: string, message: string, model?: string): Promise<void> {
  try {
    const action = nextConsentAction(errorReports(), asking)
    if (action === 'skip') return
    if (action === 'ask') {
      asking = true
      try {
        const c = COPY[publicSettings().uiLang] ?? COPY.en
        const w = getWin()
        const opts = { type: 'question' as const, buttons: [c.yes, c.no], defaultId: 0, cancelId: 1, message: c.q, detail: c.d, noLink: true }
        const r = w ? await dialog.showMessageBox(w, opts) : await dialog.showMessageBox(opts)
        update({ errorReports: r.response === 0 ? 'on' : 'off' })
        getWin()?.webContents.send('engine', { type: 'settings', settings: publicSettings() })
        if (r.response !== 0) return
      } finally {
        asking = false
      }
    }
    const fp = fingerprint(stage, message)
    const day = new Date().toISOString().slice(0, 10)
    if (!shouldSend(fp, reportsSent(), day)) return
    markReportSent(fp, day)
    await sendReport(buildReport({ ...base(), kind: 'error', stage, error: message.slice(0, 2000), model, fp, log: logTail(200) }))
  } catch (e) {
    log('warn', 'support', e)
  }
}

// Maya in the Help panel: the buyer's own producer model (free fallbacks on a free model), the guide, the app state
// and the last 80 log lines. History lives only in the panel (at most 20 turns). No usable key: { noKey: true }.
export interface HelpTurn { role: 'user' | 'maya'; text: string }
export async function askMaya(history: HelpTurn[], state: string, lang: string): Promise<{ text: string } | { noKey: true }> {
  const prod = AGENTS.find((a) => a.id === 'producer')!
  const m = modelFor('producer', prod.defaultModel)
  if (!publicSettings().hasKey || missingProviders([{ agent: prod, model: m }]).length) return { noKey: true }
  const cap = capHelp((Array.isArray(history) ? history : []).slice(-20).filter((t) => t && typeof t.text === 'string' && t.text.trim()), logTail(80))
  const user = cap.turns.map((t) => `${t.role === 'user' ? 'BUYER' : 'MAYA'}: ${t.text}`).join('\n\n')
  const system = `You are Maya, the producer cat of The Smartest Cat AI, answering a buyer in the app's Help panel.
Answer in the language of the app interface (${lang}). Be short: at most 6 sentences or a short numbered list.
Name buttons exactly as the buyer sees them (the guide gives the Russian names in brackets). Use only the guide, the app state and the log below; never invent features or settings.
If the problem needs the developer (a bug, a crash, something the guide does not cover), say so in one sentence and end your answer with the line [SEND].
Never ask for or repeat API keys, licence keys or passwords.

${GUIDE}

APP STATE
${state}

LAST LOG LINES (keys removed)
${cap.log || '(empty)'}`
  const r = await chat({ model: m, fallbacks: isFreeModel(m) ? FREE_FALLBACKS.text ?? [] : prod.fallbacks, system, user: user || 'Hello', maxTokens: 800, temperature: 0.3, retries: 2 })
  return { text: r.text.trim() }
}
