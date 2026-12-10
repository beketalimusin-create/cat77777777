import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateEvent, applyEvent, trialDecision, applyTrial, applyLicence, summary, EVENTS } from './funnel.js'

const HW = 'a'.repeat(32)
const INST = '12345678-1234-1234-1234-123456789abc'
const T1 = '2026-12-10T10:00:00.000Z'
const T2 = '2026-12-11T10:00:00.000Z'

test('event: only known events from a real hwid are accepted', () => {
  const ok = validateEvent({ hwid: HW, install: INST, event: 'app_start', version: '1.0.6', lang: 'ru' })
  assert.deepEqual(ok, { ok: true, ev: { hwid: HW, install: INST, event: 'app_start', version: '1.0.6', lang: 'ru' } })
  assert.equal(validateEvent({ hwid: HW, event: 'hack' }).ok, false)
  assert.equal(validateEvent({ hwid: 'not-hex', event: 'app_start' }).ok, false)
  assert.equal(validateEvent({ hwid: HW, event: 'app_start', install: 'x' }).ok, true, 'a bad install id is dropped, not fatal')
  assert.equal(validateEvent({ hwid: HW, event: 'app_start', install: 'x' }).ev.install, '')
  assert.equal(validateEvent(null).ok, false)
  assert.deepEqual(EVENTS, ['app_start', 'trial_done'])
})

test('event: the first time of each step is kept, later ones only count', () => {
  let r = applyEvent(null, { hwid: HW, install: INST, event: 'app_start', version: '1.0.6', lang: 'ru' }, T1)
  assert.equal(r.first, T1)
  assert.equal(r.startAt, T1)
  assert.equal(r.starts, 1)
  r = applyEvent(r, { hwid: HW, install: INST, event: 'app_start', version: '1.0.7', lang: 'en' }, T2)
  assert.equal(r.startAt, T1)
  assert.equal(r.starts, 2)
  assert.equal(r.last, T2)
  assert.equal(r.version, '1.0.7')
  r = applyEvent(r, { hwid: HW, install: INST, event: 'trial_done', version: '1.0.7', lang: 'en' }, T2)
  assert.equal(r.trialDoneAt, T2)
  assert.equal(r.first, T1)
})

test('trial: one free video per computer, a licence or an unknown computer is always allowed', () => {
  assert.equal(trialDecision(null).allowed, true)
  assert.equal(trialDecision({ first: T1 }).allowed, true)
  assert.equal(trialDecision({ first: T1, trialAt: T1 }).allowed, false)
  assert.equal(trialDecision({ first: T1, trialAt: T1, licenceAt: T2 }).allowed, true)
})

test('trial: an allowed trial is stamped once, a refused one is counted', () => {
  let r = applyTrial(null, HW, true, T1)
  assert.equal(r.trialAt, T1)
  assert.equal(r.first, T1)
  r = applyTrial(r, HW, false, T2)
  assert.equal(r.trialAt, T1)
  assert.equal(r.blocked, 1)
  assert.equal(r.blockedAt, T2)
  r = applyTrial(r, HW, false, T2)
  assert.equal(r.blocked, 2)
})

test('licence: the first activation is kept', () => {
  let r = applyLicence(null, HW, T1)
  assert.equal(r.licenceAt, T1)
  r = applyLicence(r, HW, T2)
  assert.equal(r.licenceAt, T1)
})

test('summary: the last 24 hours and all time, in one Telegram message', () => {
  const now = Date.parse('2026-12-11T15:00:00Z')
  const recs = [
    { first: '2026-12-11T09:00:00Z', startAt: '2026-12-11T09:00:00Z', trialAt: '2026-12-11T09:05:00Z', trialDoneAt: '2026-12-11T09:40:00Z' },
    { first: '2026-12-11T10:00:00Z', startAt: '2026-12-11T10:00:00Z', trialAt: '2026-12-11T10:01:00Z', blocked: 2, blockedAt: '2026-12-11T12:00:00Z' },
    { first: '2026-12-05T10:00:00Z', startAt: '2026-12-05T10:00:00Z', trialAt: '2026-12-05T10:01:00Z', trialDoneAt: '2026-12-05T11:00:00Z', licenceAt: '2026-12-11T14:00:00Z' },
    { first: '2026-12-01T10:00:00Z', licenceAt: '2026-12-01T10:00:00Z' },
  ]
  const s = summary(recs, { day: 3, total: 12 }, now)
  assert.deepEqual(s.day, { downloads: 3, started: 2, trial: 2, trialDone: 1, bought: 1, blocked: 1, trialNoBuy: 1 })
  assert.deepEqual(s.total, { downloads: 12, started: 3, trial: 3, trialDone: 2, bought: 2, blocked: 1, trialNoBuy: 1 })
  assert.match(s.text, /24 ч/)
  assert.match(s.text, /Скачали: 3/)
  assert.match(s.text, /Сделали пробное видео и не купили: 1/)
  assert.ok(s.text.length < 1000)
})
