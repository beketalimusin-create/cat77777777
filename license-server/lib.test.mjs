// node --test license-server/   (pure functions of lib.js: licence keys, the Whop user token, the key page)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeKey, parseKey, verifyUserToken, resetAllowed, keyPage } from './lib.js'

const b64u = (buf) => Buffer.from(buf).toString('base64url')
const APP = 'app_O0jVfizuIWsPBy'

async function keyPair(kid) {
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
  const jwk = await crypto.subtle.exportKey('jwk', k.publicKey)
  return { priv: k.privateKey, jwk: { ...jwk, kid, alg: 'ES256', use: 'sig' } }
}
async function token(priv, kid, claims) {
  const head = b64u(JSON.stringify({ alg: 'ES256', typ: 'JWT', ...(kid ? { kid } : {}) }))
  const body = b64u(JSON.stringify(claims))
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, priv, new TextEncoder().encode(head + '.' + body))
  return head + '.' + body + '.' + b64u(sig)
}

test('key round trip', async () => {
  const k = await makeKey('mem_ABC123xyz', 's3cret')
  assert.match(k, /^CAT-ABC123xyz-[A-Z2-7]{10}$/)
  assert.equal(await parseKey(k, 's3cret'), 'mem_ABC123xyz')
  assert.equal(await parseKey('  ' + k + '\n', 's3cret'), 'mem_ABC123xyz')
  assert.equal(await parseKey('cat' + k.slice(3).replace(/-([A-Z2-7]{10})$/, (_, x) => '-' + x.toLowerCase()), 's3cret'), 'mem_ABC123xyz')
  assert.equal(await parseKey(k.slice(0, -1) + (k.endsWith('A') ? 'B' : 'A'), 's3cret'), null)
  assert.equal(await parseKey(k, 'other'), null)
  assert.equal(await parseKey('WHOP-XXXX', 's3cret'), null)
})

test('user token', async () => {
  const now = 1_800_000_000
  const good = await keyPair('k1')
  const evil = await keyPair('k1')
  const jwks = { keys: [good.jwk] }
  const claims = { sub: 'user_1', iss: 'urn:whopcom:exp-proxy', aud: APP, exp: now + 300 }
  assert.deepEqual(await verifyUserToken(await token(good.priv, 'k1', claims), jwks, APP, now), { userId: 'user_1' })
  assert.equal(await verifyUserToken(await token(good.priv, 'k1', { ...claims, aud: 'app_other' }), jwks, APP, now), null)
  assert.equal(await verifyUserToken(await token(good.priv, 'k1', { ...claims, iss: 'someone' }), jwks, APP, now), null)
  assert.equal(await verifyUserToken(await token(good.priv, 'k1', { ...claims, exp: now - 1 }), jwks, APP, now), null)
  assert.equal(await verifyUserToken(await token(evil.priv, 'k1', claims), jwks, APP, now), null)
  assert.equal(await verifyUserToken(await token(good.priv, 'k9', claims), jwks, APP, now), null)
  assert.equal(await verifyUserToken('not.a.token', jwks, APP, now), null)
})

test('reset only own membership', () => {
  assert.equal(resetAllowed({ user_id: 'user_1', product_id: 'prod_F9KBCxjo5oYm4' }, 'user_1', 'prod_F9KBCxjo5oYm4'), true)
  assert.equal(resetAllowed({ user_id: 'user_2', product_id: 'prod_F9KBCxjo5oYm4' }, 'user_1', 'prod_F9KBCxjo5oYm4'), false)
  assert.equal(resetAllowed({ user_id: 'user_1', product_id: 'prod_OTHER' }, 'user_1', 'prod_F9KBCxjo5oYm4'), false)
})

test('key page', () => {
  assert.match(keyPage({ kind: 'key', key: 'CAT-A-B', bound: true }), /CAT-A-B/)
  assert.match(keyPage({ kind: 'key', key: 'CAT-A-B', bound: true }), /Reset activation/)
  assert.doesNotMatch(keyPage({ kind: 'key', key: 'CAT-A-B', bound: false }), /Reset activation/)
  assert.doesNotMatch(keyPage({ kind: 'no_token' }), /CAT-/)
  assert.match(keyPage({ kind: 'no_purchase', storeUrl: 'https://whop.com/x' }), /https:\/\/whop\.com\/x/)
  assert.match(keyPage({ kind: 'key', key: '<script>', bound: false }), /&lt;script&gt;/)
  assert.match(keyPage({ kind: 'key', key: '<b>', bound: false }), /&lt;b&gt;/)
  assert.match(keyPage({ kind: 'key', key: 'K', bound: true, exp: 'exp_123' }), /action="\/whop\/experiences\/exp_123\/reset"/)
  assert.match(keyPage({ kind: 'key', key: 'K', bound: false }), /href="https:\/\/smartest-cat-license\.thesmartestcat\.workers\.dev\/download" target="_blank"/)
})
