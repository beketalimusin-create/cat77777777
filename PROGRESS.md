# Agent Studio: build log (overnight 26-27 Nov 2026)

Design: C:\Users\Админ\herodotus\agents_studio\DESIGN.md (v2, product for sale, Whop + Microsoft Store).
App: C:\AgentStudio\app (electron-vite react-ts, Electron 44, React 19, Remotion 4.0.538).

## Decisions taken by Claude (owner asleep, said "build it fully")
- v1.0 formats: Documentary (16:9, photos/documents/maps/quotes/AI illustrations, any niche) + Short (9:16) cut from the same project + thumbnail. Archival video clips: later (images only in v1).
- Storage: JSON files per project (no native modules). Settings in userData/settings.json, OpenRouter key encrypted with safeStorage.
- Rendering: Remotion bundle prebuilt into resources/video at build time; renderMedia with serveUrl = that folder; project files served to Chromium via a local 127.0.0.1 static server; audio (voice + music with ducking) mixed inside the Remotion composition, so no ffmpeg step.
- TTS: OpenRouter /api/v1/audio/speech (heygen/heygen-voice-1-turbo, voice bram), PCM -> WAV in JS.
- Images: Wikimedia Commons API, Openverse API, NASA Images API (no keys), optional Pexels key; AI illustrations via google/gemini-3.1-flash-lite-image.
- License: Whop validate_license; build without WHOP key = developer build (no license screen).
- Pricing model: configured in Whop, not in the app.

## Structure
- src/main: index.ts, settings.ts, openrouter.ts, agents.ts, engine.ts, sources.ts, render.ts, server.ts, license.ts, audio.ts
- src/shared/types.ts
- src/renderer/src: App.tsx, office/*, panels/*, wizard, settings
- video/src: index.ts, Doc.tsx (doc, short, thumb compositions)

## Status
(updated as work goes)
- 00:00-01:00 27 Nov: scaffold, engine (10 stages), OpenRouter client, archives, Remotion templates (doc/short/thumb) bundled OK, UI (office with 12 animated characters, panels, gates, wizard, settings), licence (Whop via Cloudflare Worker in ../license-server), electron-builder config, EULA, icon, SELLING.md, README.
- Live checks: TTS works (PCM 44.1k mono, ~$0.000015/word); Sonar works ($0.005/req); image gen needs >= $1 balance (owner's balance ~$0.27).
- e2e1: angles OK (3 good angles), research failed "empty answer" x4 inside the app although the same client works in plain Node and in an Electron probe. e2e2 running with AGENT_STUDIO_DEBUG=1 to capture the raw stream.
- ~00:45 27 Nov: fixed (1) Haiku 5.5 empty answers (reasoning ate max_tokens) -> reasoning effort low + min 2500 tokens; (2) 240 s total timeout killed Kimi script -> idle timeout 120 s + 20 min cap; (3) App.tsx hook order; (4) agents reset after each call; review panel auto-close; licence gate on start.
- e2e3: angles + research (with producer send-back) OK, $0.016. Script aborted by old timeout. e2e4 started (AGENT_STUDIO_AUTOTEST_RESUME=1, log ../scratch/e2e4) to continue the same project from the script stage.
- (done) check e2e4 result (stages script -> package, render downloads Chrome Headless Shell on first run); fix what breaks; then `npm run release:prepare` + `npm run build:win`; try appx build; final report to owner in Russian.
- Owner's OpenRouter balance ~$0.22: AI illustrations need >= $1, so the test uses archive images only.
- e2e4: full pipeline done ($0.052): video 88.7 s 1080p, short 44.5 s, two thumbnails, captions.srt, upload.txt. Problems found: irrelevant/duplicate images, captions not matching the picture, "Unknown authorUnknown author", -20.1 LUFS.
- 04:00-05:40 27 Nov, fixes and checks (e2e5-e2e9, all redo from images on the same project):
  - archivist hung: 1-2 MB thumbnails sent to the vision model -> previews shrunk to 512 px JPEG (nativeImage), body read under timeout, vision call retries 2 / idle 60 s; JSON retry no longer stringifies image parts;
  - broad fallback queries (topic proper names, e.g. "Titanic") with a note to the vision model; caption changes only when the picture is really downloaded;
  - lines without a picture reuse a real picture of the video (not the neighbour's, no caption) instead of an empty text card;
  - HTML entities and "Anonymous Unknown author" cleaned in credits; pickImage prompt: reject same-word different subjects, names only from the title;
  - voice normalise target RMS 0.24 -> final mix -14.8 LUFS, peak -3.2 dBFS;
  - redo() set status paused (was quitting autotest via stale "done"); 402 message says image models need >= $1; artist stops retrying after a credits error.
- Release: Remotion/zod versions pinned exactly; `npm run release:prepare` + `npm run build:win` -> dist/AgentStudio-Setup-1.0.0.exe (243 MB).
  - Packaged build bugs found and fixed: react/react-dom were devDependencies (main process crashed: Cannot find module 'react/jsx-runtime'); Remotion compositor could not run from app.asar -> binariesDirectory = app.asar.unpacked.
  - Verified: packaged exe re-rendered the test project (video, short, thumbs); silent install /S to a test folder, first run shows the Welcome wizard, silent uninstall removes files and the desktop shortcut.
  - Store: appx builds with dummy identity once the electron-builder cache is on an ASCII path (Cyrillic user folder breaks makeappx). Added `npm run build:store` (checks identity, uses C:\eb-cache). Not tested: running the app installed from the Store package.
- Known limits: the vision model sometimes accepts a same-word wrong subject (Titan sub chart for Titanic), the buyer can replace it at the Images gate; AI illustrations untested (balance < $1).

## 27.11.2026 — The Smartest Cat AI: painted cat team, new look, installer art
- Renamed Agent Studio -> The Smartest Cat AI ("Smartcat AI" belongs to smartcat.ai). appId ai.thesmartestcat.app,
  exe SmartestCatAI, installer SmartestCatAI-Setup-${version}.exe, projects folder Documents\The Smartest Cat AI.
- The 12 agents are now painted cats (scratch/catrig): code-painted layers (claude-drawing PastelVignette), each layer
  painted twice (colour + all-black) to get exact alpha; packed to WebP 800x600 in src/renderer/public/cats/<id>/,
  manifest src/renderer/src/office/cats.ts. One shared rig (pivots) for all cats; CSS animations per agent state:
  idle (looks around), thinking (types, looks at the screen), done (blissful closed eyes + badge), error (ears flat).
  Breathing, blinking (lids cut from the head fur), ear twitches, tail, steam, screen glow on every cat, desynced.
- Coats/accessories: Maya calico + tortoiseshell glasses; Theo grey tabby + scarf; Lena white + bow; Omar brown tabby +
  magnifier; Ivy ginger tabby + beret; Sam tuxedo + photo archive; Kai siamese + drawing tablet; Bram black +
  headphones + mic; Nia russian blue + beanie + mixer; Rui orange bicolour + two monitors; Ada silver tabby + black
  glasses + checklist; Leo buff tabby + bow tie + box. Each monitor shows that cat's work.
- Office: painted night-studio backdrop (window, city, moon, string lights, shelves, wooden floor); 4x3 grid sized to
  the room height. Portraits in the agent card, sidebar logo, first-run wizard shows the whole team.
- Palette moved to deep navy + warm coral accent. New app icon (Maya), Store tiles (build/appx), NSIS installer sidebar,
  header and icons, run-after-finish.

## 27.11.2026 (later) — four features: auto-update, free trial, Russian UI, YouTube upload
- Microsoft Store dropped (his call: "через майкрософт стор не надо ничего делать"). Store files stay but are unused.
- Auto-update: electron-updater, generic provider, feed URL from resources/release.json `updateUrl` (empty = off).
  Checks 8 s after start, then every 6 h, downloads in the background; sidebar shows progress and "Restart to update".
- Free trial: without a licence (only in builds with licenseEndpoint) one video up to 3 min, enforced in the main
  process (project:create caps minutes, remembers trialProjectId; project:start allowed only for that project).
  Remotion renders a corner watermark "Made with The Smartest Cat AI" (video and Short). Wizard licence step has
  "Try free: 1 video"; the app opens without a licence, sidebar shows the trial banner with Buy / Enter key.
- Russian UI: src/renderer/src/i18n.ts, t() keyed by the English text, tr() for engine text (exact + regex patterns),
  agent roles/descriptions and stage names; Settings and wizard language select (auto / English / Русский).
- YouTube upload (src/main/youtube.ts): OAuth desktop loopback + PKCE, refresh token encrypted with safeStorage,
  resumable 8 MB chunks with resume, thumbnail via thumbnails.set (JPEG), containsSyntheticMedia from the AI flag,
  description built from packaging + chapters + sources + image credits + music + AI note. Panel opens after
  "Approve and finish" and from the project bar of finished projects. Buyer can add an own OAuth client in Settings.
  Not tested end to end: needs a real Google OAuth client. Google limits (checked on the quota page 27.11.2026):
  unverified project = uploads forced private until the YouTube audit; videos.insert has its own default quota of
  100 calls/day per project, shared by all buyers.
- Debug: AGENT_STUDIO_JS runs JS in the page before the AGENT_STUDIO_SHOT screenshot (window.__studio.set opens panels);
  `--user-data-dir=<dir>` gives a clean profile. Screenshots checked: Russian office, settings, wizard licence step,
  trial new-video form, YouTube panel with a demo project.

## 27.11.2026 (evening) — many AI providers, voice picker, 12 UI languages, installer language
- src/main/ai.ts replaces openrouter.ts. Model ids: "provider:model"; a plain id = OpenRouter (old settings keep working).
  Providers: OpenRouter, OpenAI, Anthropic, Google Gemini, DeepSeek, Groq, xAI, Mistral, Perplexity, ElevenLabs,
  Ollama, LM Studio, custom OpenAI-compatible server. Chat through the OpenAI-compatible API for all; on a 400 that
  names a parameter (temperature, max_tokens, stream_options, reasoning_effort...) the parameter is dropped and the
  request sent again. Images: OpenRouter chat images, or /images/generations (OpenAI, Google, xAI). Speech:
  OpenRouter /audio/speech (rate read from Content-Type, e.g. audio/pcm;rate=24000), OpenAI pcm 24 kHz, ElevenLabs
  pcm_24000; everything resampled to 44.1 kHz. Cost: exact for OpenRouter, estimated for others from the same
  model's OpenRouter price, 0 for local.
- Voices: OpenRouter /models?output_modalities=speech lists 43 speech models with supported_voices (HeyGen,
  ElevenLabs, Gemini TTS, Qwen, Mistral Voxtral...). OpenAI voices static, ElevenLabs from /v1/voices (own clones).
  Agent card and Settings: provider + model picker, voice list, Listen button (voice:preview returns a WAV data URL).
- Settings → AI providers: key per provider (encrypted, providerKeys in settings.json), local check, custom base URL,
  "Use for the whole team" (presetFor picks a model per agent by kind from the provider's /models list).
  Wizard step "AI provider" with a provider select; non-OpenRouter providers apply the preset automatically.
- UI languages: en (default), ru, es, pt, de, fr, it, tr, hi, id, ja, ko in src/renderer/src/locales/*.ts, 318 keys
  each (parity checked by script). Dictionary keys with {placeholders} double as templates for engine messages.
- Installer: NSIS language selector (12 languages); build/installer.nsh writes $LANGUAGE to install-lang.txt next to
  the exe (not on silent updates); settings map the LCID to the UI language until the user picks one in the app.
- Verified live: Perplexity chat via ai.ts ($0.005), Gemini TTS preview 2.9 s, 520 OpenRouter models (43 speech),
  ElevenLabs voices via OpenRouter, Ollama "not running" message. Not tested with real keys: OpenAI, Anthropic,
  Google, DeepSeek, Groq, xAI, Mistral, Perplexity direct, ElevenLabs direct, Ollama/LM Studio running.

## 28 Nov 2026: audit wave 1 + ready-made teams
- Audits (Qwen + PDF) checked item by item: audit/ВЕРДИКТ_ПО_АУДИТАМ.md. Correction to an earlier entry here: the
  chatJson retry with pictures was NOT fixed before; it sent the image parts as JSON text. Fixed now (note added as an
  extra text part).
- Main process: single instance lock; settings.json written atomically (tmp + rename, tmp read as fallback);
  error log userData/logs/app.log (2 MB rotation, keys redacted, uncaught errors, engine error toasts, IPC errors);
  sandbox true, will-navigate blocked, no app menu and devtools closed in packaged builds, permission requests denied;
  AGENT_STUDIO_* env hooks and window.__studio only in developer builds (env licence/update URL overrides too).
- IPC: every project id checked (/^[\w-]{1,64}$/ and must exist), stage ids checked, fileUrl rejects '..' and absolute
  paths, project:readText removed. Deleted project no longer comes back (save() ignores projects not in the map).
- Budget: cleanBudget (0.1-1000, NaN/0 -> default) in settings, create and setBudget; project bar button
  "$spent / $budget" edits it; Delete button with confirm. Projects folder change: blocked while a project runs,
  then the list reloads from the new folder and the file server root follows.
- Licence: a transient failure (offline, whop_unavailable, not_configured) no longer writes "invalid"; checkedAt moves
  only on a definite answer, so the 14-day offline grace counts from the last good check. Licence state sealed with
  DPAPI (licenseSeal): editing settings.json by hand gives "invalid" and a fresh online check. Trial watermark also
  when the project id is the stored trial id. Worker: WHOP_API_KEY check, optional PRODUCT_ID, read-back after PATCH
  (race), hwid format check, no CORS. Needs `wrangler deploy` (SELLING.md).
- File server: random token in every URL, path.relative containment, HEAD, validated ranges (416), stream errors end
  the response instead of crashing, no-store.
- AI: chat waits for the OpenRouter price list before estimating; Perplexity per-request fee added; speech/image
  cost estimates for direct providers (speechCost/imageCost tables); abort listener removed after each request;
  vision only for known vision families (seesImages); audio-preview/realtime models no longer listed as voices;
  preflight before a run lists agents whose provider has no key; image-only OpenRouter models asked for
  modalities ["image"] (Recraft failed with ["image","text"]); WebP illustrations saved as .webp.
- Engine: Stop reaches archive searches, thumbnails, downloads, the illustrator and the image picker; broken HTML
  entities in archive metadata no longer throw; quote check works for any alphabet and « » „ “ 「 」 quotes; topic
  words in any alphabet, first word kept; storyboard tokens scale with the script; SRT cues at least 0.3 s; render
  progress events carry projectId; on-screen CHAPTER / AI ILLUSTRATION / Short CTA in the narration language;
  thumbnail font size from the longest word; music fade safe for videos under 4.5 s; .part.mp4 removed on failure;
  render threads also limited by RAM (2.5 GB per thread).
- YouTube: description fitted to 5000 BYTES (sources then description text then chapters are shortened, licence
  credits never), < > replaced in title, description and tags; upload refuses an over-long description with a clear
  message; byte counter in the upload form.
- Renderer: boot error screen (reason + Try again + Open the error log) instead of an endless loading screen.
- Ready-made teams (presets.ts, Settings → Ready-made teams, and the wizard's OpenRouter step): Free (all :free
  models, $0), Cheap (defaults), Best quality. Free team: free models fall back only to free models; producer review
  rounds skipped and the image picker used only for broad searches to stay near 45 requests per 6-minute video;
  researcher without web search gets Wikipedia articles fetched by the app (research.ts, narration-language + English
  edition) and may quote only from that text; daily free limit (429 free-models-per-day) gives a clear "continue
  tomorrow" message; free requests left today shown from GET /key free_model_daily_requests. OpenRouter limits
  checked in their docs 28 Nov: :free = 20/min, 50/day under $10 purchased, 1000/day from $10.
- Free models checked live at $0: nemotron-3-ultra (JSON ok, 10 s), ernie-5.5-flash (2 s), nemotron-3.5-super-vl
  (vision ok), recraft-v4.1-flash-v2:free (image, WebP), heygen-voice-1-turbo:free (44.1 kHz). gemma-4-31b:free was
  rate-limited upstream, kept only as a fallback.
- Tests: `npm test` (scripts/test-text.mjs): YouTube byte fitting, quote normalisation, labels, file server token /
  sibling-folder escape / ranges / deleted file; `--net` adds the Wikipedia search. 12 locales at 358 keys.

## 28 Nov 2026 (evening): eight features (queue, estimate, languages, topics, channel look, Shorts, export, Piper)
- Queue (src/main/queue.ts, userData/queue.json): topics one per line, made one after another on autopilot
  (brief.auto: producer takes the first angle, gates approved by the engine and logged "Autopilot approved: …").
  Pauses when the user stops its project; needs a licence. powerSaveBlocker 'prevent-app-suspension' while the queue
  works or a project waits for the free limit.
- Free daily limit: FriendlyError.quota; the stage goes back to pending, project.resumeAt = next 00:05 UTC
  (text.ts nextFreeReset, 05:05 Astana) and Engine.resumeDue (every minute) starts it again. Stop clears resumeAt.
- Estimate (src/main/estimate.ts, IPC 'estimate'): requests and USD per agent from the current models (ai.ts
  agentPlan: OpenRouter prices, speech per character, ~$0.035 per AI picture, Perplexity fee). Calibrated on real runs:
  6-min cheap team ≈ $0.47 (real $0.49). Free team 6 min ≈ 78 requests (not 45 as written before: the free preset text
  is corrected), ≈ 28 with a local voice. New-video form and queue show cost, requests, free requests and whether
  today's free limit is enough.
- Language versions (Engine.makeVersions, PROMPTS.translate): writer translates script + on-screen text + packaging
  keeping block ids, narrator records voice_<lang>/, renderAll renders out/<lang>/video.mp4 + Shorts, captions,
  thumbnail, upload.txt. YouTube upload: pick a version; the original can carry the finished translations as
  YouTube localizations (snippet.defaultLanguage + localizations). Multi-audio tracks are NOT done (the Data API
  cannot upload them, and the dubbed timing differs).
- Topic finder (src/main/topics.ts): YouTube search suggestions (suggestqueries ds=yt, seed + question words +
  letters, scored by rank), then one producer request (PROMPTS.topics) for 6 topics. Searches show at once (~0.7 s),
  ideas follow (free nemotron ≈ 37 s). "Make this video" or "Add to the queue".
- Channel look (Settings): channel name, logo (copied to userData/brand, served as root 'brand'), accent colour,
  headline font Anton/Playfair, 2.2 s intro, 5.4 s end card with SUBSCRIBE in the narration language, corner logo
  (video and thumbnail). Doc.tsx uses a Look context. Off by default.
- Several Shorts: brief.shorts 1-5; Short 1 from the opening, Short k from chapter k; out/short_k.mp4; p.shorts;
  every Short has its own upload button.
- Export for editing (xmeml.ts, Engine.exportEdit): FCP7 XML for DaVinci Resolve / Premiere: V1 pictures (WebP turned
  into PNG with the bundled ffmpeg) and stills of text cards, V2 the rendered video switched off, A1 voice lines,
  A2 music looped at level 0.16, captions.srt, README.txt. Folder export/ (export/<lang>/ for versions).
- Piper (src/main/piper.ts): provider 'piper:local', voice = narration language, engine rhasspy/piper 2023.11.14-2
  (MIT) + one voice per language downloaded on first use, md5-checked. Only commercially usable voices: en john (PD),
  es claude (Apache-2.0), de thorsten-high (CC0), ru denis, pt faber, it paola (CC0). Other languages fall back to the
  online narrator.
  29 Nov live test (ru denis): download + md5 OK. Three real bugs fixed:
  1. plain 'tar' resolved to Git's GNU tar ("Cannot connect to C:") -> System32\tar.exe by full path, PowerShell
     Expand-Archive fallback;
  2. espeak cannot open its data under a non-ASCII path (Cyrillic Windows user name) -> when userData is non-ASCII,
     Piper lives in C:\ProgramData\SmartestCatAI\piper (old download moved once), and --espeak_data is passed;
  3. Piper 1.5 voices (ru/pt/it) list two-letter vowel clusters (aɪ aʊ ɔɪ eɪ oʊ) that the 2023 engine refuses
     ("is not a single codepoint") -> dropped from the .onnx.json after the md5 check (fitOldEngine). The engine never
     emits them; training counts: ru 1 of ~100k, it 25 of 21,559, pt 1,321 of 84,623 (pt diphthongs may sound a bit
     off, not checked by ear). en/es/de voices are 1.0 format, unaffected.
  Result: Russian line synthesized in 0.6 s for 10 s of audio, earshot Speech 0.90.
- Fixed on the way: OpenRouter refuses more than 3 models per request (fallbacks now deduplicated and capped);
  flex column lists squeezed their rows to nothing (flex-shrink 0).
- Tests: npm test 25 checks (estimate, xmeml, reset time added). 12 locales at 451 keys.

## 29 Nov 2026: Piper live test, MoneyPrinterTurbo ideas (word captions, stock video, TikTok/Instagram, agent CLI)
- Piper live (ru denis): 3 real bugs fixed (Git tar, espeak on Cyrillic paths, Piper 1.5 vowel clusters), see the Piper
  note above. Full free Russian video through the queue with Piper: 7 lines, 69.5 s voice, video 86 s + Short 54 s,
  projects folder with Cyrillic path, $0.
- Bug found in that video: on-screen text in English in a Russian video. The storyboard prompt never got the language;
  free-team captions came from English archive titles. Now: "On-screen text language" in the shotlist request, the
  picker writes captions in the narration language, non-English free videos show archive pictures without a caption.
- Word-by-word captions in Shorts: text.ts wordChunks (Intl.Segmenter, so Japanese works; weights by length plus
  pauses at punctuation; chunks of up to 3 words / 18 letters; quotes and brackets dropped), Doc.tsx WordCaptions
  (accent colour on the spoken word, spring pop, long words shrink). Brand.words, default on. Long video: none.
- Stock video: sources.ts pexelsVideos (api.pexels.com/v1/videos/search, size=medium, mp4 1000-1920 px) and
  pixabayVideos (pixabay.com/api/videos, large/medium with thumbnail). Asset.video + seconds; `file` stays the still
  frame (thumbnails, QA, export stills). PhotoScene plays OffthreadVideo muted in a Loop. Export puts the clip in the
  XML, repeated when the line is longer. Free team never takes clips. Settings: pixabay key, stockVideo toggle.
  NOT tested live (no Pexels/Pixabay key); response fields checked against both API docs.
- TikTok / Instagram: social.ts via Upload-Post (POST api.upload-post.com/api/upload, Apikey header, async_upload,
  status poll /api/uploadposts/status). Settings: Upload-Post key + profile name. SocialBox in the YouTube panel.
  p.social records posts. NOT tested live (no Upload-Post account). Free plan has no TikTok ($24/mo plan).
- Agent CLI: parseCli (text.ts) --make/--minutes/--language/--shorts/--budget; first launch and second-instance argv
  go to the queue. resources/agent-skill/SKILL.md bundled (extraResources), Settings button shows it.
- Not taken from MoneyPrinterTurbo: Edge TTS (unofficial Microsoft endpoint, against its terms in a paid app).
- Tests: npm test 29 checks. Locales: 25 new keys x 11 languages.
- Second free Russian Piper video (2026-11-29-a910f5): on-screen captions now Russian. Found and fixed: word captions
  ran over the big title of the first Short scene (now high on title/chapter scenes, low on quote/number cards);
  the final error after retries still said "Retrying…" (now "... Press Retry to try again.", template key
  {m} Press Retry to try again. + base messages in 11 languages); project bar squeezed the error into a sliver (wraps now).
  Packaging failed there on an empty answer from a free model (external; Retry continues).
- CLI checked in a dev profile: --make queued the topic with --minutes/--language/--shorts.
- Installer rebuilt and installed silently (exit 0).


## 3 Dec 2026: version 1.0.3 (8 paid features from the GitHub competitor review)
- Feed preview, cost card, X and LinkedIn posts; video from a link; redo one block or scene with words + locks;
  word captions in the long video (optional); competitor topic radar (buyer's YouTube Data API key);
  learn from your own channel (optional yt-analytics.readonly permission). All paid licence only.
- 54 checks pass (npm test). Packaged build starts; installer uploaded to R2 and verified (download SHA-512 equals
  latest.yml), then latest.yml published. /download points at 1.0.3.
- Not run live: the AI calls of redo/radar idea, the radar and channel reads against real YouTube data.
- For the built-in Google client, the watch-time option needs YouTube Analytics API enabled and the
  yt-analytics.readonly scope on the consent screen.
