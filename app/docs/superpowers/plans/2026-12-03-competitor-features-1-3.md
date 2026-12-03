# Competitor features 1-3 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** YouTube feed preview, cost card and X/LinkedIn posts in the final review, paid licences only.

**Architecture:** Pure helpers in `src/main/text.ts` (tested by `scripts/test-text.mjs`), one new optional pair of fields on `Packaging`, one new IPC for saving the card, UI in `FinalGate` (`src/renderer/src/panels/Panels.tsx`).

**Tech Stack:** Electron + React + TypeScript, esbuild-based checks in `scripts/test-text.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-03-competitor-features-design.md`

## Global Constraints

- Paid only: renderer shows features when `!meta.licenseRequired || settings.license.status === 'valid'`; main skips work when `p.trial`.
- Every UI string through `t()`, Russian line added in `src/renderer/src/locales/ru.ts`.
- No copied code from competitor projects. No new paid AI call: posts ride on Leo's existing packaging call.

## Review Focus

- Old projects without `xPost`/`linkedin` open the final review without errors (fields optional, UI hides empty ones).
- A model that returns an X post over 270 characters or with a hashtag wall: the post is cut on a word boundary and keeps at most 2 hashtags.
- AI cost $0 (free team) or under one cent: the card says "$0" / "under $0.01", never "$0.00" or "NaN".
- `project:saveCard` with a path outside the project's `out` folder is refused.
- A project with no thumbnail yet: preview and card still render (grey placeholder).

---

### Task 1: Pure helpers

**Files:** Modify `src/main/text.ts` (post cleaners), create `src/shared/format.ts` (`costLabel`, `clockLabel`, used by main and renderer), test both in `scripts/test-text.mjs` (load `format.ts` as `F`).

**Interfaces — Produces:**
- `cleanXPost(s: string): string` — trims, max 270 chars cut on a word boundary (no trailing punctuation fragment), keeps the first 2 `#hashtags`, drops the rest.
- `cleanLinkedin(s: string): string` — trims, max 1300 chars on a word boundary, collapses 3+ newlines to 2.
- `costLabel(usd: number): string` — `0` → `"$0"`, `>0 && <0.01` → `"under $0.01"`, else `"$" + usd.toFixed(2)`; non-finite → `"$0"`.
- `clockLabel(sec: number): string` — `429` → `"7:09"`, `3725` → `"1:02:05"`, invalid → `"0:00"`.

- [ ] Step 1: tests in `scripts/test-text.mjs`:
```js
assert.equal(F.costLabel(0), '$0'); assert.equal(F.costLabel(0.004), 'under $0.01'); assert.equal(F.costLabel(0.493), '$0.49'); assert.equal(F.costLabel(NaN), '$0')
assert.equal(F.clockLabel(429), '7:09'); assert.equal(F.clockLabel(3725), '1:02:05'); assert.equal(F.clockLabel(-1), '0:00')
const x = T.cleanXPost('word '.repeat(80) + '#a #b #c #d'); assert.ok(x.length <= 270 && !/\s$/.test(x)); assert.equal(T.cleanXPost('Hi #a #b #c').match(/#/g).length, 2)
assert.ok(!/\n{3}/.test(T.cleanLinkedin('a\n\n\n\nb'))); assert.ok(T.cleanLinkedin('w '.repeat(900)).length <= 1300)
```
- [ ] Step 2: `npm test` → FAIL (functions missing).
- [ ] Step 3: implement in `text.ts`.
- [ ] Step 4: `npm test` → all ok.

### Task 2: X and LinkedIn posts from Leo

**Files:** `src/shared/types.ts` (Packaging), `src/main/agents.ts` (PROMPTS.package), `src/main/engine.ts` (package stage ~line 687, `writeUpload` ~line 1240), FinalGate in Panels.tsx, `locales/ru.ts`.

**Interfaces — Consumes:** `cleanXPost`, `cleanLinkedin`. **Produces:** `Packaging.xPost?: string`, `Packaging.linkedin?: string`.

- [ ] Prompt: add to Leo's task "an X post (up to 270 characters, the most surprising fact plus a question, at most 2 hashtags, no link) and a LinkedIn post (3 short paragraphs: the story, what it teaches, an invitation to watch)"; JSON gains `"xPost":"...","linkedin":"..."`.
- [ ] Parser maps them through the cleaners; stored only when `!p.trial`.
- [ ] `writeUpload` appends `X POST` and `LINKEDIN POST` sections only when the fields are non-empty.
- [ ] FinalGate: two textareas with "Copy" buttons, shown when the field exists and the user is paid.
- [ ] Verify: `npm run typecheck` passes.

### Task 3: Feed preview and cost card

**Files:** new `src/renderer/src/panels/Growth.tsx` (FeedPreview, CostCard), FinalGate uses them, `src/renderer/src/assets/app.css`, `src/main/index.ts` (IPC), `locales/ru.ts`.

**Interfaces — Consumes:** `costLabel`, `clockLabel` from `src/shared/format.ts`. **Produces:** IPC `project:saveCard(id: string, pngBase64: string) → string` (absolute path of `out/cost_card.png`).

- [ ] FeedPreview: switches dark/light, desktop/phone, title index, thumbnail index. Desktop card: thumbnail 360×202, duration badge (`clockLabel(p.video.duration)`), title clamped to 2 lines, channel (connected channel or `t('Your channel')`), `t('0 views · just now')`. Phone card: full width thumbnail, same lines.
- [ ] CostCard: canvas 1200×630: dark background, thumbnail A on the left 640×360, title (wrapped, max 3 lines), length, big cost `costLabel(p.spentUsd)` with `t('AI cost of this video')`, footer "Made by 12 AI cats · The Smartest Cat AI". Button "Save cost card" → `project:saveCard`, then opens the folder.
- [ ] IPC writes only to `<projectDir>/out/cost_card.png`; base64 must start as a PNG (`iVBORw0KGgo`), else throws.
- [ ] Trial user sees one line `t('Feed preview and cost card are in the full version.')`.
- [ ] Verify: typecheck; run the dev app with the screenshot hook on the Uruk project's package gate; preview and saved card look right.
- [ ] Commit all three tasks.
