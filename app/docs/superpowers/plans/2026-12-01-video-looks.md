# Video Looks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A buyer picks one of four looks for a video (`classic`, `collage`, `journal`, `engraving`) and the whole video, its Shorts and thumbnail are rendered in that look; the three new looks need a licence.

**Architecture:** A pure `src/shared/looks.ts` defines the ids and the licence rule. The engine stores `Brief.look`, resolves it against the licence before rendering and passes `look` in the timeline props. `video/src/Doc.tsx` becomes a dispatcher; each look lives in `video/src/looks/<id>.tsx`. Textures are painted ahead of time by Python generators in `video/looks-src/` into `video/public/looks/<id>/`. Engraving turns pictures into line engravings once per render through a new Remotion still `engrave`, cached in the project folder.

**Tech Stack:** TypeScript, Electron, React 19, Remotion 4.0.538, electron-vite; Python 3 + numpy + Pillow (developer machine only, for textures).

**Spec:** `docs/superpowers/specs/2026-11-30-video-looks-design.md` (mockups: `docs/superpowers/specs/style-mockups/`)

## Global Constraints

- Look ids, exactly: `classic`, `collage`, `journal`, `engraving`. UI names: "Classic", "Vox collage", "Motion journal", "Engraving".
- No `look` on an old project = `classic`. `classic` must render exactly as today.
- `collage`, `journal`, `engraving` only with an active licence; the trial project and an unlicensed app render `classic` (checked in the main process).
- No Python in the shipped app. No new model calls, no change to the estimate.
- Text never cut or out of frame in any look, 16:9 and 9:16, on long words and all 12 languages; AI-illustration label, image credit, trial watermark and channel logo visible in every look.
- Render time per look at most `classic` + 25% on the same video; installer grows at most 15 MB.
- Scenes are pure functions of the frame number (no unseeded random, no clock).
- Handwriting font: OFL licence and Cyrillic coverage. MIT notice in `resources/` for any file copied from bang-motion, claude-drawing or vox-explainer.
- The channel accent colour and headline font (`Brand.accent`, `Brand.font`) apply only to `classic`; the other looks use their own palette and fonts.
- Every new user-facing string goes into all 11 `src/renderer/src/locales/*.ts` (key = English text).
- The project has no git. Instead of commits: after every task `npm run typecheck` and `npm test` must pass; after any change under `video/` also `npm run video:bundle`.
- Downloads (the font) need Бекет's yes in chat first: state file name, source and size.

## Review Focus

- An old project (no `look`) or a project made before this change, re-rendered: expect `classic`, identical stills. Test in Task 1 and Task 2.
- The trial project whose brief says `collage` (default taken from settings): expect a `classic` render and a log line, not an error. Test in Task 1.
- A scene without a picture (`card`, `quote`, `stat`, asset `none`) in `collage` and `engraving`: expect a layout without the torn photo / plate, no empty frame. Stills in Task 4, 5, 6.
- A long German or Russian headline under the collage highlighter or the journal kinetic title, and the Shorts word captions: expect the existing shrink rules to keep it inside the frame. Stills in Task 4 and 5.
- A Pexels/Pixabay stock clip in `engraving`: expect an engraving of a still frame of the clip with a slow push-in, no crash. Test in Task 6.

---

### Task 1: Look ids, licence rule, data fields, CLI

**Files:**
- Create: `src/shared/looks.ts`
- Modify: `src/shared/types.ts` (`Brief`, `Brand`, `QueueDefaults`), `src/main/settings.ts` (`cleanBrand`, defaults), `src/main/text.ts` (`parseCli`), `src/main/engine.ts` (`create`, render stage, new `setLook`), `src/main/index.ts` (IPC `project:setLook`), `src/main/queue.ts` (pass `defaults.look`), `resources/agent-skill/SKILL.md`
- Test: `scripts/test-text.mjs`

**Interfaces:**
- Produces: `export type LookId = 'classic' | 'collage' | 'journal' | 'engraving'`; `export const LOOKS: { id: LookId; name: string; paid: boolean }[]` (`classic` is the only `paid: false`); `export function isLook(v: unknown): v is LookId`; `export function resolveLook(requested: unknown, licensed: boolean): LookId`
- Produces: `Brief.look?: LookId`, `Brand.look: LookId` (default `'classic'`), `QueueDefaults.look?: LookId`
- Produces: `parseCli` returns `defaults.look?: LookId`; an unknown `--look` value returns `{ error: string }` listing the four ids (the caller prints it and exits with code 2)
- Produces: `Engine.setLook(id: string, look: LookId): Promise<void>` — sets `brief.look`, then redoes from the `render` stage; throws `FriendlyError('Styles are part of the licence. Activate your licence first.')` when the look is paid and `canRun(id)` is false or the project is the trial
- Produces: `Engine.lookFor(p: Project): Promise<LookId>` — `resolveLook(p.brief.look, licensed && !trial)`; when it downgrades it logs `Style: <name> needs a licence, rendering Classic` to the project log

- [ ] **Step 1: Write the failing tests** in `scripts/test-text.mjs`

```js
const L = await load('src/shared/looks.ts')
assert.equal(L.resolveLook(undefined, true), 'classic'); ok('old project without a look: classic')
assert.equal(L.resolveLook('collage', true), 'collage'); ok('licensed: the chosen look')
assert.equal(L.resolveLook('engraving', false), 'classic'); ok('no licence: classic')
assert.equal(L.resolveLook('neon', true), 'classic'); ok('unknown look: classic')
assert.deepEqual(L.LOOKS.map((l) => l.id), ['classic', 'collage', 'journal', 'engraving'])
assert.equal(T.parseCli(['--make', 'Why the Titanic had no binoculars', '--look', 'journal']).defaults.look, 'journal'); ok('--look parsed')
assert.ok(/classic.*collage.*journal.*engraving/.test(T.parseCli(['--make', 'Why the Titanic had no binoculars', '--look=neon']).error)); ok('unknown --look explained')
```

- [ ] **Step 2: Run** `npm test` — expected: FAIL (module `src/shared/looks.ts` missing).
- [ ] **Step 3: Implement** `src/shared/looks.ts`, the type fields, `cleanBrand` (accept only `isLook`), `parseCli` (`--look` / `--look=`), `create` keeping a valid `look`, `lookFor`, `setLook`, IPC `h('project:setLook', (id, look) => engine.setLook(pid(id), look))`, queue passing `look`, one line in `SKILL.md` (`--look classic|collage|journal|engraving`). Add the new error string to all 11 locales.
- [ ] **Step 4: Run** `npm run typecheck && npm test` — expected: PASS, all checks.

### Task 2: Look plumbing in the video engine, `classic` unchanged

**Files:**
- Create: `video/src/looks/classic.tsx` (today's scene components moved out of `Doc.tsx` unchanged), `video/src/looks/index.ts` (look → scene renderer map), `scripts/look-stills.mjs`
- Modify: `video/src/Doc.tsx` (dispatcher + `LookCtx`), `video/src/index.ts`, `src/main/engine.ts` (`Timeline.look`, `thumbProps(img, text, look)`), `src/main/render.ts` (comp union gets `'engrave'` for Task 6)

**Interfaces:**
- Consumes: `LookId` from Task 1 (`import type { LookId } from '../../src/shared/looks'`)
- Produces: `VideoProps.look?: LookId`, `ThumbProps.look?: LookId`; `video/src/looks/index.ts` exports `export type LookKit = { scene: (s: Scene, vertical: boolean, logo?: string) => React.ReactNode; caption: React.FC<{ s: Scene; vertical: boolean }>; words: React.FC<{ chunks: WordChunk[]; scenes: Scene[] }>; cta: React.FC<{ text: string; vertical: boolean }>; thumb: React.FC<ThumbProps>; background: string }` and `export const KITS: Record<LookId, LookKit>`
- Produces: `scripts/look-stills.mjs <timeline.json> <look> <outDir>` — bundles `video/`, renders one still per scene type (middle of the first scene of each type), for `doc` and `short`, named `<comp>-<type>.png`, plus `thumb.png`

- [ ] **Step 1: Make golden stills** before touching `Doc.tsx`: export the timeline of the Titanic test project (`~/Documents/Agent Studio/2026-11-26-e4bc2f`, copy it into the current projects folder first) to `docs/superpowers/plans/fixtures/titanic-timeline.json` and render `classic` stills into `.../fixtures/golden/`.
- [ ] **Step 2: Move** the scene components into `looks/classic.tsx`, build `KITS` with only `classic` filled (the other three point at `classic` for now), make `Doc.tsx` pick `KITS[props.look ?? 'classic']`, pass `look` from the engine timeline and `thumbProps`.
- [ ] **Step 3: Run** `node scripts/look-stills.mjs docs/superpowers/plans/fixtures/titanic-timeline.json classic <tmp>` and compare with the golden stills — expected: pixel-identical (same file hashes, or max channel difference 0).
- [ ] **Step 4: Run** `npm run typecheck && npm test && npm run video:bundle` — expected: PASS.

### Task 3: Textures and handwriting font

**Files:**
- Create: `video/looks-src/paper.py`, `video/looks-src/collage_bits.py`, `video/looks-src/README.md`; output `video/public/looks/collage/{paper,paper_v,tape_1,tape_2,stamp_ring}.webp`, `video/public/looks/journal/{grain,grid}.webp`, `video/public/looks/engraving/{paper,paper_v,wash_1,wash_2,frame}.webp`; `video/public/fonts/<hand>.woff2`; `resources/THIRD-PARTY.txt`
- Modify: `video/src/Doc.tsx` `Fonts` (add the hand font face `Hand`)

**Interfaces:**
- Produces: the files above at exactly these paths; `_v` = 1080x1920 variant, others 1920x1080 (tape and stamp: transparent WebP, any size); CSS font family `Hand`

- [ ] **Step 1: Ask Бекет** for the font download (name, source URL on github.com/google/fonts, size); on yes download into `video/public/fonts/`. Suggested: Caveat (OFL, Latin + Cyrillic).
- [ ] **Step 2: Write the generators** from `style-mockups/engrave.py` and `collage.html` (paper with fibre noise, foxing, vignette; watercolour washes with a drying ring; masking tape with torn ends; red stamp ring) using numpy + Pillow and the claude-drawing helpers where useful; fixed seeds.
- [ ] **Step 3: Run** `python -I video/looks-src/paper.py && python -I video/looks-src/collage_bits.py` — expected: all listed files exist; total size of `video/public/looks` under 6 MB.
- [ ] **Step 4: Write** `resources/THIRD-PARTY.txt` (font licence line; MIT notices only if a file was copied from the skills).

### Task 4: `journal` look

**Files:**
- Create: `video/src/looks/journal.tsx`
- Modify: `video/src/looks/index.ts`

**Interfaces:**
- Consumes: `LookKit`, `Scene`, textures from Task 3
- Produces: `KITS.journal`; helper `export function countTo(value: string, p: number): string` in `journal.tsx` — counts the leading number of `value` from 0 to its value by `p` (0..1), keeping the rest of the string, thousands separators and decimals as in `value` (`'1,503'` at 0.5 → `'752'`; `'37 sec'` at 1 → `'37 sec'`; non-numeric → unchanged)

- [ ] **Step 1: Write the failing test** in `scripts/test-text.mjs`

```js
const J = await load('video/src/looks/journal.tsx')
assert.equal(J.countTo('37 sec', 1), '37 sec'); assert.equal(J.countTo('37 sec', 0), '0 sec')
assert.equal(J.countTo('1,503', 1), '1,503'); assert.equal(J.countTo('2.5%', 1), '2.5%'); assert.equal(J.countTo('April', 0.3), 'April'); ok('stat counter')
```

- [ ] **Step 2: Run** `npm test` — expected: FAIL.
- [ ] **Step 3: Implement** the kit per spec "journal" and mockup `2-motion-journalism.png`: dark grid + grain background, photo card with mono source tag, `stat` big counter with blurred trail, skewed yellow marker on key words, chapter = number + top progress line (`at / total`), kinetic title words with directional blur, cut-with-blur transition ≤ 0.4 s, own caption, word captions and thumb.
- [ ] **Step 4: Run** `npm test`, then `node scripts/look-stills.mjs ... journal <tmp>` and a German and a Russian copy of the fixture (titles replaced by the longest real titles from the locales) — expected: tests PASS; stills match the mockup's language; no text outside the frame; AI label, credit and watermark visible; `card`/`quote`/`stat` scenes and a block whose asset is `none` render a full layout without an empty photo card.

### Task 5: `collage` look

**Files:**
- Create: `video/src/looks/collage.tsx`
- Modify: `video/src/looks/index.ts`

**Interfaces:**
- Consumes: `LookKit`, textures and `Hand` font from Task 3
- Produces: `KITS.collage`; `export function tornPolygon(seed: number, amp: number, n?: number): string` (CSS `polygon(...)`, deterministic for a seed) and `export function circleZone(w: number, h: number, vertical: boolean): { x: number; y: number; r: number } | null` (the rule-based red-pen zone: right third for a wide picture, upper middle for a tall one, `null` for a picture narrower than 600 px)

- [ ] **Step 1: Write the failing test**

```js
const C = await load('video/src/looks/collage.tsx')
assert.equal(C.tornPolygon(7, 1.4), C.tornPolygon(7, 1.4)); assert.notEqual(C.tornPolygon(7, 1.4), C.tornPolygon(8, 1.4)); ok('torn edge deterministic')
assert.equal(C.circleZone(500, 400, false), null); assert.ok(C.circleZone(1600, 900, false).x > 1000); ok('pen circle zone')
```

- [ ] **Step 2: Run** `npm test` — expected: FAIL.
- [ ] **Step 3: Implement** per spec "collage" and mockup `1-vox-collage.png`: paper texture, B/W sepia torn photos with tape, ±2–4° tilt, camera push to the scrap then hold, second smaller scrap = the previous block's picture (only if it exists), headline in Anton with a highlighter drawn left to right, handwritten labels with dotted arrow (`Hand`), red stamp for `sub` dates, chapter pill, red-pen circle only where `circleZone` is not null and the scene has a caption, scrap-flies transition ≤ 0.4 s, scenes without a picture use the paper + text layout.
- [ ] **Step 4: Run** `npm test` and the stills (English, German, Russian, and a Hindi and a Japanese copy for the `Hand` fallback) — expected: PASS; no clipped text; handwritten labels fall back to a system font in Hindi/Japanese and stay readable.

### Task 6: `engraving` look and the engraving cache

**Files:**
- Create: `video/src/Engrave.tsx` (still composition `engrave`), `video/src/looks/engraving.tsx`
- Modify: `video/src/index.ts` (register `engrave`), `src/main/engine.ts` (pre-render step before `renderAll` and engraved URLs in `timeline`), `src/main/render.ts`
- Test: `scripts/test-text.mjs`

**Interfaces:**
- Consumes: `renderStillImage('engrave', props, frame, out)`, textures from Task 3
- Produces: still `engrave` with props `{ src: string; video?: boolean; at?: number; width: number; height: number }` (size from `calculateMetadata`), transparent PNG of ink lines; algorithm as `style-mockups/engrave.py` (tone → line screen with darkness-driven thickness and slight bend, cross-hatch in deep shadow, contours, faded edges), done once on a canvas or WebGL in the composition
- Produces: `Engine.engraveAll(p: Project): Promise<void>` — for every asset with a file writes `assets/engraved/<blockId>.png`, skipped when it exists and is newer than the source; stock clips use a frame from the middle of the clip
- Produces: pure `export function engravedPath(file: string, blockId: string): string` in `src/main/text.ts` (`'assets/c1b1.jpg', 'c1b1'` → `'assets/engraved/c1b1.png'`)

- [ ] **Step 1: Write the failing test**

```js
assert.equal(T.engravedPath('assets/c1b1.jpg', 'c1b1'), 'assets/engraved/c1b1.png'); ok('engraved file name')
```

- [ ] **Step 2: Run** `npm test` — expected: FAIL.
- [ ] **Step 3: Implement** `engravedPath`, the `engrave` still, `engraveAll` (called in the render stage when `lookFor(p)` is `engraving`, and for language versions), the timeline using engraved URLs in this look, and the kit per spec "engraving" and mockup `3-painted-engraving.png`: old paper, double-line frame, plate caption "ENGRAVED AFTER A PHOTOGRAPH" in the video language (new entry in `labelsFor`, all 12 narration languages), watercolour wash, Playfair headings, rust handwritten notes, "PLATE" + roman numerals for chapters, reveal mask on entry, page/dissolve transition ≤ 0.4 s, stock clips as a still engraving with a slow push-in.
- [ ] **Step 4: Run** `npm test`, the stills (add one scene with a local MP4 as a stock clip to a copy of the fixture, and keep the scenes without a picture), and a full render of the fixture in `engraving` and `classic` with timing — expected: PASS; the stock-clip scene shows an engraved still with a push-in; scenes without a picture show paper + text, no empty plate; engraving render time ≤ classic × 1.25 including `engraveAll`; a second render reuses the cache (no new `engraved/*.png` written).

### Task 7: Prompts per look

**Files:**
- Modify: `src/main/agents.ts` (storyboard prompt), `src/main/engine.ts` (illustration prompt style)

**Interfaces:**
- Consumes: `Engine.lookFor`
- Produces: `export const LOOK_HINT: Record<LookId, string>` and `export const LOOK_ART: Record<LookId, string>` in `src/shared/looks.ts`; values: hints as spec "Модели и агенты" (`journal`: prefer `stat` with an exact number; `collage`: handwritten captions up to 5 words; `engraving`: old-book captions; `classic`: `''`); art: `engraving` = "pen and ink engraving, cross-hatching, sepia", `collage` = "paper cut-out collage", `journal` and `classic` = today's style string

- [ ] **Step 1: Write the failing test**

```js
assert.equal(L.LOOK_HINT.classic, ''); assert.ok(/stat/.test(L.LOOK_HINT.journal)); assert.ok(/engraving/.test(L.LOOK_ART.engraving)); ok('look hints')
```

- [ ] **Step 2: Run** `npm test` — expected: FAIL.
- [ ] **Step 3: Implement**: append `LOOK_HINT[look]` to the storyboard user message (only when not empty) and use `LOOK_ART[look]` as the illustration style; when the formats spec's `imageStyle` exists later it overrides `LOOK_ART`.
- [ ] **Step 4: Run** `npm run typecheck && npm test` — expected: PASS; the free-team estimate test values unchanged.

### Task 8: Interface

**Files:**
- Modify: `src/renderer/src/panels/Panels.tsx` (new-video form near `call<Project>('project:create'`, `BrandBox`, project header, change-look control), `src/renderer/src/assets/app.css`, `src/renderer/public/looks/{classic,collage,journal,engraving}.webp` (320x180 previews cut from the mockups and a `classic` still), all 11 locales

**Interfaces:**
- Consumes: `LOOKS`, `Settings.brand.look`, `licenseRequired`/licence state already in the store, IPC `project:setLook`
- Produces: component `LookPicker({ value, onChange, locked }: { value: LookId; onChange: (l: LookId) => void; locked: boolean })` used by the form and `BrandBox`

- [ ] **Step 1: Implement** the picker (four cards with preview and name; when locked the three paid cards show a lock and "With a licence", click opens Settings → Licence), the form default from `brand.look`, `BrandBox` default picker (accent and font only shown for `classic`), the look name in the project header, "Change style" next to "Redo edit" calling `project:setLook`; strings in all 11 locales.
- [ ] **Step 2: Run** `npm run typecheck`, then dev screenshots with `AGENT_STUDIO_SHOT` (licensed profile and unlicensed profile, `settings.json` `{"onboarded": true}` in a `--user-data-dir`) of the form and Settings — expected: cards visible; locked state in the unlicensed profile; no layout overflow at 1280x800.
- [ ] **Step 3: Run** the i18n check (every `t()` string present in all locales) — expected: 0 missing.

### Task 9: Acceptance, demo videos, installer

**Files:**
- Create: `docs/superpowers/plans/fixtures/demo/` (four MP4s and their Shorts)

- [ ] **Step 1: Render** the Titanic fixture project and its Short in all four looks, timing each — expected: `classic` matches the golden stills; the other three look like the mockups; each render time ≤ `classic` × 1.25.
- [ ] **Step 2: Unlicensed check**: in an unlicensed profile make the trial video with `collage` chosen — expected: rendered in `classic`, project log has the downgrade line, "Change style" refuses with the licence message.
- [ ] **Step 3: Run** `npm run typecheck && npm test && npm run video:bundle && npm run build:win` — expected: PASS; installer size ≤ previous + 15 MB.
- [ ] **Step 4: Send** Бекет the four demo videos and the stills sheet.
