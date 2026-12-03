import os from 'node:os'
import crypto from 'node:crypto'
import { execSync } from 'node:child_process'
import { getLicenseKey, licenseState, setLicenseState, update } from './settings'
import { LICENSE_ENDPOINT, PURCHASE_URL } from './config'

// Licence check against our own small server (license-server/worker.js), which talks to Whop.
// No licence endpoint configured = developer build: the licence screen is skipped.

export function hwid(): string {
  let id: string
  try {
    id = execSync('reg query HKLM\\SOFTWARE\\Microsoft\\Cryptography /v MachineGuid', { encoding: 'utf8', windowsHide: true }).split('REG_SZ').pop()!.trim()
  } catch {
    id = os.hostname() + os.cpus()[0]?.model + os.totalmem()
  }
  return crypto.createHash('sha256').update('agent-studio:' + id).digest('hex').slice(0, 32)
}

const REASONS: Record<string, string> = {
  unknown_key: 'This licence key was not found. Copy it again from your purchase on Whop (section "Your licence key").',
  membership_inactive: 'This licence is not active (cancelled or expired).',
  bound_to_another_machine: 'This key is already used on another computer. Open your purchase on Whop, section "Your licence key", press Reset activation, then try again.',
  whop_unavailable: 'The licence service is busy. Try again in a minute.',
  bad_request: 'The licence key looks wrong.',
}

export function licenseRequired(): boolean {
  return !!LICENSE_ENDPOINT
}

// transient = no answer from the service (offline, timeout, Whop busy): the stored state is left as it was.
export async function activate(key: string): Promise<{ ok: boolean; message: string; transient?: boolean }> {
  if (!LICENSE_ENDPOINT) {
    setLicenseState('dev', '')
    return { ok: true, message: 'Developer build: no licence needed.' }
  }
  let j: { valid: boolean; reason?: string }
  try {
    const r = await fetch(LICENSE_ENDPOINT.replace(/\/$/, '') + '/validate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: key.trim(), hwid: hwid() }), signal: AbortSignal.timeout(20000) })
    j = (await r.json()) as { valid: boolean; reason?: string }
  } catch {
    return { ok: false, transient: true, message: 'No connection to the licence service. Check your internet.' }
  }
  if (j.valid) {
    update({ licenseKey: key })
    setLicenseState('valid', '…' + key.trim().slice(-4), hwid())
    return { ok: true, message: 'Licence activated. Thank you!' }
  }
  if (j.reason === 'whop_unavailable' || j.reason === 'not_configured') return { ok: false, transient: true, message: REASONS.whop_unavailable }
  setLicenseState('invalid', '…' + key.trim().slice(-4))
  return { ok: false, message: REASONS[j.reason ?? ''] ?? 'This licence key is not valid.' }
}

// Weekly re-check. Without an answer from the service the app keeps working for 14 days after the last good check
// (checkedAt changes only on a definite answer, so a failed check does not restart or end the 14 days).
export async function recheck(): Promise<'valid' | 'invalid' | 'dev' | 'none'> {
  if (!LICENSE_ENDPOINT) return 'dev'
  const st = licenseState()
  const key = getLicenseKey()
  if (!key) return 'none'
  const age = Date.now() - st.checkedAt
  if (st.status === 'valid' && age >= 0 && age < 7 * 864e5) return 'valid'
  const r = await activate(key)
  if (r.ok) return 'valid'
  if (r.transient && st.status === 'valid' && age >= 0 && age < 14 * 864e5) return 'valid'
  return 'invalid'
}

export const purchaseUrl = (): string => PURCHASE_URL
