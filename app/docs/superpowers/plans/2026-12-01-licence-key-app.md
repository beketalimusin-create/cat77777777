# Licence Key App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A buyer of "The Smartest Cat!" sees a signed licence key in a "Your licence key" section of their Whop purchase, and the app accepts that key.

**Architecture:** Pure key and token functions live in `license-server/lib.js` and are tested with `node --test`. `worker.js` uses them for `/validate` (keys starting `CAT-`) and for a new Whop app page `/whop/experiences/<exp_id>`. The private Whop app "The smartest cat app" points its experience view at that page and is added to the product.

**Tech Stack:** Cloudflare Worker (plain JS, Web Crypto), Whop API v1, Node 24 test runner, Electron app locales.

**Spec:** `docs/superpowers/specs/2026-12-01-licence-key-app-design.md`

## Global Constraints

- Product: `prod_F9KBCxjo5oYm4`. Whop app id: `app_O0jVfizuIWsPBy`. Token: ES256, JWKS `https://api.whop.com/.well-known/jwks.json` (cache 12 h), `iss = urn:whopcom:exp-proxy`, `aud = app_O0jVfizuIWsPBy`.
- Key format: `CAT-<membership id without "mem_">-<first 10 chars of base32(HMAC-SHA256(membership id, KEY_SECRET))>`.
- `KEY_SECRET` is generated locally and put with `wrangler secret put`; never printed, never in a file in the repo.
- Keys without `CAT-` keep the current path (Whop Software keys). `/validate` replies keep their current `reason` values.
- The app is not published on the Whop App Store. The page is English, no external scripts.
- No git: after each task run `node --test license-server/` (Tasks 1–2) or `npm run typecheck && npm test` in `app/` (Task 4).

## Review Focus

- A buyer who moved to a new PC: the key is bound to the old one. Expect a "Reset activation" button on the key page that clears `hwid` for that buyer's own membership only (my call: Whop's own reset exists only with its Software app). Test in Task 1 (`resetAllowed`) and live in Task 5.
- A key pasted with spaces or a line break around it, or with a lower-case prefix or signature: expect it to be accepted. Test in Task 1.
- A visitor who opens the page URL directly, outside Whop (no token): expect the "Open this section from your purchase on Whop" page, status 401, no key. Test in Task 2.
- A buyer with a refunded or cancelled purchase opening the page: expect "No active purchase found" with the store link, no key. Live in Task 5.
- A forged token signed by another key, or with `aud` of another app, or expired: expect rejection. Test in Task 1.

---

### Task 1: Key and token functions

**Files:**
- Create: `license-server/lib.js`, `license-server/lib.test.mjs`

**Interfaces:**
- Produces: `export async function makeKey(membershipId: string, secret: string): Promise<string>`
- Produces: `export async function parseKey(key: string, secret: string): Promise<string | null>` — returns `mem_...` or `null`; trims spaces and line breaks; the `CAT-` prefix and the signature are case-insensitive, the membership id part is case-sensitive
- Produces: `export async function verifyUserToken(token: string, jwks: { keys: object[] }, appId: string, nowSec: number): Promise<{ userId: string } | null>` — ES256 over `header.payload`, `kid` lookup, checks `iss`, `aud` (string or array), `exp`, returns `sub` as `userId`
- Produces: `export function resetAllowed(membership: { user_id: string; product_id?: string }, userId: string, productId: string): boolean`

- [ ] **Step 1: Write the failing tests** (`node:test`, `assert`; make an ES256 key pair with `crypto.subtle.generateKey`, export its public JWK with a `kid`, sign test tokens in the test)

```js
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
  // good token -> { userId: 'user_1' }; wrong aud, wrong iss, expired, signed by another key, missing kid -> null
})
test('reset only own membership', () => {
  assert.equal(resetAllowed({ user_id: 'user_1', product_id: 'prod_F9KBCxjo5oYm4' }, 'user_1', 'prod_F9KBCxjo5oYm4'), true)
  assert.equal(resetAllowed({ user_id: 'user_2', product_id: 'prod_F9KBCxjo5oYm4' }, 'user_1', 'prod_F9KBCxjo5oYm4'), false)
  assert.equal(resetAllowed({ user_id: 'user_1', product_id: 'prod_OTHER' }, 'user_1', 'prod_F9KBCxjo5oYm4'), false)
})
```

The `user token` test lists its five `null` cases as separate asserts with tokens built in the test.

- [ ] **Step 2: Run** `node --test license-server/` — expected: FAIL (module missing).
- [ ] **Step 3: Implement** `lib.js` with Web Crypto only (`crypto.subtle`, works in Node 24 and Workers); base32 alphabet RFC 4648 without padding; the signature part compared case-insensitively.
- [ ] **Step 4: Run** `node --test license-server/` — expected: PASS.

### Task 2: Worker routes, secrets, deploy

**Files:**
- Modify: `license-server/worker.js`, `license-server/wrangler.toml` (`[vars] WHOP_APP_ID = "app_O0jVfizuIWsPBy"`)
- Test: `license-server/lib.test.mjs` (page renderer)

**Interfaces:**
- Consumes: Task 1 functions
- Produces: `export function keyPage(state: { kind: 'key'; key: string; bound: boolean } | { kind: 'no_token' } | { kind: 'no_purchase'; storeUrl: string } | { kind: 'reset_done'; key: string }): string` in `lib.js` (HTML; key text HTML-escaped)
- Produces routes: `POST /validate` (adds the `CAT-` branch before the Whop lookup), `GET /whop/experiences/:exp` (page), `POST /whop/experiences/:exp/reset` (same-origin form, token checked again, then `PATCH /memberships/:id` with `metadata: {}`, which Whop documents as the key reset)

- [ ] **Step 1: Write the failing test**

```js
test('key page', () => {
  assert.match(keyPage({ kind: 'key', key: 'CAT-A-B', bound: true }), /CAT-A-B/)
  assert.match(keyPage({ kind: 'key', key: 'CAT-A-B', bound: true }), /Reset activation/)
  assert.doesNotMatch(keyPage({ kind: 'no_token' }), /CAT-/)
  assert.doesNotMatch(keyPage({ kind: 'key', key: '<script>', bound: false }), /<script>/)
})
```

- [ ] **Step 2: Run** `node --test license-server/` — expected: FAIL.
- [ ] **Step 3: Implement** `keyPage` (dark page, orange accent, key in a monospace box, Copy button with inline script, "Download the app" → `/download`, three install steps, the "Unknown publisher → More info → Run anyway" note, "Reset activation" only when `bound`) and the routes; JWKS cached in a module variable for 12 h; membership lookup `GET /memberships?user_id=<u>&product_id=prod_F9KBCxjo5oYm4&statuses=active&statuses=trialing&statuses=completed` (first item). Generate `KEY_SECRET` with `crypto.randomBytes(32)` piped straight into `npx.cmd wrangler secret put KEY_SECRET` without echoing it.
- [ ] **Step 4: Run** `node --test license-server/`, `npx.cmd wrangler deploy`, then `curl -s -o /dev/null -w "%{http_code}" https://smartest-cat-license.thesmartestcat.workers.dev/whop/experiences/exp_test` — expected: tests PASS, deploy OK, `401`; `/validate` with `mem_test_not_real` still `unknown_key`; `/validate` with a `CAT-` key of a wrong signature → `unknown_key`.

### Task 3: Whop app setup (built-in browser, Бекет is signed in)

- [ ] **Step 1:** Developer → "The smartest cat app" → App details: description "Your licence key and download for The Smartest Cat AI", Base URL `https://smartest-cat-license.thesmartestcat.workers.dev`, Experience path `/whop/experiences/[experienceId]`, upload the cat icon (512x512 from the app's portrait), Save. Do not press Publish.
- [ ] **Step 2:** Install the app into "smartcatalgo auto flow" (install button / link), name the section "Your licence key".
- [ ] **Step 3:** Products → "The Smartest Cat!" → Apps: toggle the new section on, Save product.
- [ ] **Step 4: Check** in Member view of the product: the section is listed; opening it as the owner shows the page (owner has no purchase → "No active purchase found" is the expected result).

### Task 4: App texts and release

**Files:**
- Modify: `app/src/main/license.ts` (`unknown_key`, `bound_to_another_machine` texts), `app/src/renderer/src/panels/Panels.tsx:1456`, all 11 locales

- [ ] **Step 1:** New texts, exactly: `'This licence key was not found. Copy it again from your purchase on Whop (section "Your licence key").'`; `'This key is already used on another computer. Open your purchase on Whop, section "Your licence key", press Reset activation, then try again.'`; `'Paste the licence key from your purchase on Whop (section "Your licence key").'` — old keys replaced in all 11 locales with translations.
- [ ] **Step 2: Run** `npm run typecheck && npm test` and the i18n check — expected: PASS, 0 missing.
- [ ] **Step 3:** `npm run build:win`, upload `.blockmap`, `.exe`, then `latest.yml` to `smartest-cat-releases` (SELLING.md section 5) — expected: `/download` serves the new build (same byte size as `dist`).

### Task 5: Live check (needs Бекет)

- [ ] **Step 1:** Бекет makes a $0 (or $1) plan on "The Smartest Cat!" and buys it with a second Whop account or his own.
- [ ] **Step 2:** The purchase shows "Your licence key" with a `CAT-` key; the key activates the app on the main PC; the same key on another PC returns "already used on another computer"; Reset activation on the page, then the other PC activates.
- [ ] **Step 3:** Refund the test purchase; the page then shows "No active purchase found" and the app's next check says the licence is not active.
