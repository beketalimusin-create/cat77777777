# Hero Video Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A 60-second English and Russian hero video for thesmartestcat.com, cut from real screen recordings of the app, with the bram voiceover and short captions, placed in the landing hero.

**Architecture:** The app runs from the dev build in a scratch profile on the Free team; ffmpeg records its window. Three new projects give the result shots. Voice, word timings and mix reuse the Herodotus Kimmel pipeline (`~/herodotus/tp/kim`); the picture is a Remotion composition in `~/herodotus/proj/aces`.

**Tech Stack:** Electron app (C:\AgentStudio\app), ffmpeg 8.1 gdigrab, OpenRouter `heygen/heygen-voice-1-turbo` voice `bram`, faster-whisper, Remotion, earshot MCP, landing build.mjs.

**Spec:** C:\AgentStudio\app\docs\superpowers\specs\2026-12-03-hero-video-design.md

## Global Constraints
- 55-65 s, 1920x1080, 30 fps, H.264 + AAC, -14 LUFS integrated, true peak below -1 dBTP; web file under 12 MB.
- Only real app screens and real app output. No Herodotus shots, no Herodotus 3D maps, no AI pictures of the app.
- Every claim already true on the landing: $0 with free models (a4), $98 once, no subscription, first video free (trial up to 3 minutes), 12 agents, video + Short + 2 thumbnails + titles/tags + one-click YouTube upload.
- The run uses the Free team only ($0). The OpenRouter key goes in through the `AGENT_STUDIO_KEY` environment variable read from `~/herodotus/.env`; never printed, never typed into a field, never in a file outside `.env`.
- Edit: per-phrase hard cuts 1-3 s, no whoosh, push-in on any shot over 3 s, music quiet under the voice (Kimmel mix levels), voice at natural speed (no atempo).
- Voice: no tags except a rare `[pause]`, no whispers; lively, not theatrical.
- Captions: 1-4 words, keywords only, app accent colour and font, never full subtitles. English video has English UI and captions; Russian video has Russian UI and captions.
- Remotion renders use a slim public dir `public_hero`; delete `remotion-webpack-bundle-*` in TEMP after every render session.
- No em dashes in captions or copy.

## Review Focus
- A free model stalls or hits the daily limit mid-run: the queue pauses (resumes 00:05 UTC); record what finished, never switch the run to paid models.
- The app window is not exactly 1920x1080 (Windows scaling): recordings come out blurry or cropped; check the first 5 s of capture before the long run.
- A caption or voice line promises something the result shots do not show: each beat's shots are checked against its words on the contact sheet.
- Russian voice reads numbers or "$98" wrongly: numbers are written out in words in the voice text.
- The muted autoplay in the hero shows only the first frames on slow connections: poster frame is a strong still (the office with the topic typed), file stays under 12 MB.

---

### Task 1: Recording setup and a 10-second test capture

**Files:**
- Create: `~/herodotus/tp/hero/rec.sh` (starts the app and records its window)
- Create: `~/herodotus/tp/hero/cap/` (recordings)

**Interfaces:**
- Produces: `rec.sh <name> <seconds> [uiLang]` writes `cap/<name>.mp4` (1920x1080, 30 fps, x264 crf 18 preset veryfast) while the dev app runs with `--user-data-dir=<scratchpad>/heroprof`, projectsDir `<scratchpad>/heroproj`, `AGENT_STUDIO_KEY` from `.env`.

- [ ] Step 1: `npm run build` in C:\AgentStudio\app. Expected: exit 0, `out/` updated.
- [ ] Step 2: write `rec.sh`: export the key from `.env` without echoing it; start `node_modules/electron/dist/electron.exe .` with the profile; set the window to 1920x1080 at (0,0) through `AGENT_STUDIO_JS` (`window.resizeTo` is not enough in Electron: use the existing debug hook or `--remote-debugging-port=9333` + CDP `Browser.setWindowBounds`); ffmpeg `-f gdigrab -framerate 30 -i title="The Smartest Cat AI"`.
- [ ] Step 3: run `rec.sh test 10`. Expected: `ffprobe` shows 1920x1080, 30 fps, about 10 s; a frame grab is sharp (text readable at 100%), no other windows over the app.
- [ ] Step 4: in that profile, set onboarded and the Free team (on camera later, see Task 2). Expected: Settings shows the key as set (masked) and the team "Free".

### Task 2: The real run, recorded (English UI)

**Files:**
- Create: `cap/en_*.mp4` (one file per stage), `cap/log.md` (what each file shows, with timestamps)

- [ ] Step 1: record on camera, in order: the office; opening "New video"; typing "The Apollo 11 landing" (natural typing speed); choosing the Free team; Start. Then queue "The sinking of the Titanic" and "Building the Panama Canal".
- [ ] Step 2: keep recording through the run in chunks (`rec.sh en_<stage> 900` repeated); at each review stop (angles, fact check, assets, package) record opening the review panel and approving.
- [ ] Step 3: when each project finishes, record: the finished video playing in the app, the Short, the two thumbnails, the files in the project folder, the "Upload to YouTube" panel (do not upload).
- [ ] Step 4: write `cap/log.md`. Expected: all three projects finished with `out/video.mp4`, `out/short.mp4`, `thumb_A.png`, `thumb_B.png`, `upload.txt`; OpenRouter spend $0 (all models `:free` or `piper:local`); `log.md` lists at least one usable 3-5 s moment for every beat in the spec.

### Task 3: Russian UI retakes

- [ ] Step 1: with `uiLang: 'ru'`, record only the UI moments of the beats (office, typing a Russian topic «Высадка Аполлона-11», review panels, finished project, upload panel) on the projects from Task 2. No new AI runs.
- Expected: `cap/ru_*.mp4` cover beats 1-4; spend $0.

### Task 4: Voice, English and Russian

**Files:**
- Create: `~/herodotus/tp/hero/narr.py` (PARTS en and ru, one key per beat: hook, team, making, result, buy), `voice/<lang>_<beat>.mp3`, `align.py`, `words_<lang>.json`

- [ ] Step 1: narr.py with the spec's English script; the Russian text in the same beats, numbers in words («девяносто восемь долларов»), under 1000 characters.
- [ ] Step 2: generate with `heygen/heygen-voice-1-turbo`, voice `bram`, as in `tp/kim` (key from `.env`).
- [ ] Step 3: align with faster-whisper (`small` for ru, `small.en` for en) into word timings.
- [ ] Step 4: check. Expected: total voice 52-60 s per language at natural speed; earshot `describe` shows no whisper; every word aligned (no gaps over 1.5 s inside a beat); listen-notes for Бекет: first take is sent to him before the edit is built if the delivery is in doubt.

### Task 5: Edit list and Remotion composition

**Files:**
- Create: `~/herodotus/tp/hero/edl.py` -> `timeline_<lang>.json` (shot per phrase: clip file, in point, length, push-in box, caption)
- Create: `~/herodotus/proj/aces/tp/Hero.tsx`, register `Hero-en` and `Hero-ru` in `Root.tsx`
- Create: `~/herodotus/proj/aces/public_hero/` (only the clips the timeline uses, trimmed with ffmpeg, plus fonts)

- [ ] Step 1: edl.py picks shots from `cap/log.md` per phrase (1-3 s, hard cuts); a shot over 3 s gets a push-in to the part of the screen the words name.
- [ ] Step 2: Hero.tsx: each shot is the clip with a slow camera (scale/translate between two boxes), a soft shadow frame on a dark office-coloured background, captions in the app accent and font, bottom-left; last 4 s an end card: app icon, "$98 once" / «$98 один раз», "First video free" / «Первое видео бесплатно».
- [ ] Step 3: render stills at each beat with `--public-dir=public_hero` and make a contact sheet. Expected: text in the UI readable, every caption matches its shot, no frame shows anything outside the app.
- [ ] Step 4: render `hero_<lang>_silent.mp4` (`--concurrency` default, public_hero). Expected: duration equals the voice timeline +/- 0.1 s.

### Task 6: Mix and export

**Files:**
- Create: `~/herodotus/tp/hero/mix.py` (Kimmel mix: voice compressor, music ducked, no whoosh)

- [ ] Step 1: music: a track from `~/herodotus/tp/music` already used and licensed for the channel, ducked under the voice at the Kimmel factor.
- [ ] Step 2: mux to `hero-en.mp4`, `hero-ru.mp4` (H.264 crf tuned so the file is under 12 MB, AAC 128k) and posters `hero-en.jpg`, `hero-ru.jpg`.
- [ ] Step 3: check. Expected: earshot `measure` -14 LUFS +/- 1, true peak below -1 dBTP; earshot `timeline` shows voice on top of music throughout; duration 55-65 s; size under 12 MB; ffprobe 1920x1080 30 fps.
- [ ] Step 4: send both videos to Бекет (SendUserFile) for review before the landing change.

### Task 7: Landing hero

**Files:**
- Modify: `C:\AgentStudio\landing\src\index.html:49-61` (hero video: per-language `hero-{{lang}}.mp4` and poster, same `.sample-frame` and Sound button), `:73-97` (the Uruk sample moves into the "out" section)
- Modify: `C:\AgentStudio\landing\i18n\strings.json` (`sample_cap` becomes the hero caption, a new key for the Uruk caption, en and ru)
- Add: `landing/src/assets/hero-en.mp4`, `hero-ru.mp4`, `hero-en.jpg`, `hero-ru.jpg`

- [ ] Step 1: only after Бекет approves the videos: make the change; `node build.mjs`. Expected: build exit 0; `dist/en/index.html` references `hero-en.mp4`, `dist/ru/index.html` references `hero-ru.mp4`.
- [ ] Step 2: open dist in the built-in browser at 1440 px and 375 px. Expected: video autoplays muted, Sound button turns the voice on, no layout shift, poster shows before load.
- [ ] Step 3: upload to the live site with the known recipe (Pages `xfer` branch -> cPanel Fileman upload + extract -> delete the xfer deployment). Expected: https://thesmartestcat.com/en/ and /ru/ play their video.
