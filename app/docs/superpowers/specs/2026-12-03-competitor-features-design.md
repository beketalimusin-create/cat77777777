# Competitor features: design

Approved by Beket on 3 December 2026 (list and order). Source: `marketing/competitors/2026-12-03-github-open-source.md`.

## Why

Free open-source tools on GitHub (darkzOGx/youtube-automation-agent, AI-Content-Studio, short-video-factory) now promise the same things we do. We close the real gaps, so that a buyer comparing us with them finds nothing missing, and keep our edge: a normal Windows installer and a finished documentary from one topic.

## Rules for every feature

- Ideas only. No code is copied from these projects (short-video-factory is AGPL-3.0).
- Paid only ("все фишки только в платном"). The free trial project never gets these features. Renderer: shown only when `!meta.licenseRequired || settings.license.status === 'valid'`; the trial user sees one short line that the feature is in the full version. Main: work is skipped when `p.trial` is set.
- All UI text goes through `t()` and gets a Russian line in `locales/ru.ts`. The other 11 locales fall back to English until the translation pass.
- No new paid AI calls where a free path works. New model calls ride along with existing ones where possible.

## Approaches considered

1. **Port the features one by one into the existing stages and panels (picked).** Each feature lands where the user already is (packaging, final review, new video form, script review). Small, testable steps, nothing new to learn for the buyer.
2. A separate "Growth" panel with all new tools. One place to find them, but it splits the flow and the user has to go looking for them.
3. Build a plugin system and add features as plugins. Flexible but heavy, and nobody asked for it.

## The eight features, in order

### 1. YouTube feed preview (final review)
A block "How it looks on YouTube" in FinalGate. Shows the thumbnails with the title options as YouTube cards: desktop (thumbnail 360 px wide, title clamped to 2 lines, channel name, "0 views · just now", duration badge) and phone (full-width thumbnail, title 2 lines). Switches: dark/light, desktop/phone, which title, which thumbnail. Pure renderer, no AI. The channel name comes from the connected YouTube channel, otherwise "Your channel".

### 2. Cost card (final review)
Button "Save cost card": a 1200×630 PNG in `out/cost_card.png` with the first thumbnail, the title, the length, the real AI cost from `p.spentUsd` and the line "Made by 12 AI cats · The Smartest Cat AI". Drawn on a canvas in the renderer and written by a new IPC `project:saveCard` (only inside the project's `out` folder). Shared on social media, it advertises the app.

### 3. X and LinkedIn posts (packaging)
Leo's packaging prompt also returns `xPost` (one post up to 270 characters, no hashtag wall) and `linkedin` (3 short paragraphs). Stored in `Packaging` as optional fields, editable in FinalGate with Copy buttons, written to `upload.txt` (sections X POST and LINKEDIN POST). Skipped for the trial project.

### 4. Video from a link
New video form gets an optional "Main source (link)" field. The researcher fetches the page text (the same fetch the research stage already uses), treats it as source S1 with exact quotes, and still finds other sources to check it. Topic can be left empty: then Maya proposes angles from the page.

### 5. Redo one scene with an instruction, lock approved scenes
In script review and image review: per block a "Redo" with a text field ("make this a wide establishing shot", "shorter"), and a lock toggle. Redo sends only that block to the writer or the archivist with the instruction. Locked blocks are never changed by later redos or reviews.

### 6. Word captions in the long video (optional)
A checkbox in the new video form, off by default: the word-by-word captions already used in Shorts, also burned into the 16:9 video. `captions.srt` stays for YouTube's own captions.

### 7. Topic radar: competitor outliers
In the topic finder: add channels (by link). The app lists their recent videos and marks the ones with 3x or more views than that channel's median. Needs a YouTube Data API key in Settings (free quota). One click turns an outlier into a new video topic with its own angle (never a copy of the title).

### 8. Learn from your channel
With the user's permission (extra read-only YouTube Analytics scope), the app reads views, average view duration and retention of uploaded videos and shows which topics and lengths worked. Maya uses the summary when she proposes angles. Biggest piece: new Google scope, works with the user's own Google client.

## Non-goals
Clipping shorts from other people's long videos, style cloning of famous creators, a timeline editor (we export to DaVinci and Premiere), an MCP server, 24/7 trend autopilot without approval, Edge TTS.

## Left to the builder
Exact layout and styling of new UI inside the existing app style; wording of prompts; how features 4-8 split into tasks, planned when their turn comes.
