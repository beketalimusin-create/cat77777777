# Hero video for the landing: design

Approved approach: A (Remotion edit of real screen recordings). Date: 2026-12-03.

## Why
The first screen of thesmartestcat.com has to tell a visitor in one minute what the app does for them and why
$98 is worth it. Today the hero shows only a sample of a finished video (Uruk), which proves the result but not
how easy it is to get. The new video shows the real app at work.

## Goals
- 60 seconds (55-65 s), 16:9, 1920x1080, English and Russian versions.
- Real screen capture of the real app, recorded by Claude. No mockups, no AI-generated pictures of the app.
- Voiceover (Бекет chose option 2) plus short on-screen captions (1-4 words each), so a muted visitor still gets it.
- Ends on the offer: $98 once, no subscription, first video free.

## Non-goals
- The advertising video (later, separate).
- Changing the rest of the landing.

## Anti-goals (a failure even if it works)
- Looks like a raw screen recording: long static stretches, tiny unreadable UI.
- Claims the app does not make good on. Every claim must already be true on the landing (FAQ a4, a8, out_*).
- Theatrical voice, whispering, sped-up voice.

## Approaches considered
- **A. Remotion edit (chosen):** recorded clips placed in frame, smooth push-ins on the part that matters,
  per-phrase cuts, captions and music. Looks like a product launch film. Cost: more build time; Remotion bundles
  fill drive C unless a slim public dir is used.
- B. ffmpeg-only cut with drawtext captions: faster, but reads as a plain screen recording. Rejected for the hero.
- Let the app make the video about itself: it makes documentary videos from a topic, not screen demos. Rejected.

## How (decided)
- **Capture:** the packaged app in a separate test profile (`--user-data-dir`), window 1920x1080, ffmpeg gdigrab of
  that window at 30 fps. Process scenes (topic typed, the cats' conveyor, log lines, fact check, voice and edit
  stages) come from a real run on **free models**, so the run costs $0. The finished results (player, Short,
  thumbnails, files, YouTube upload button) come from **2-3 new projects made in the app** on topics with the
  strongest archive imagery (Claude's pick: Apollo 11 landing, Titanic, building the Panama Canal), plus Uruk.
  The best shots of those real outputs go into the "Result" beat. Бекет asked for the Herodotus 3D maps and best
  Herodotus shots; they were made by Claude's own Remotion pipeline, not by the app, so they are NOT used (a buyer
  would expect the app to make them). Putting the 3D maps into the app is a possible later feature; the hero video
  gets re-cut once it ships.
- **Edit (Herodotus rules):** cuts per phrase from word timings, 1-3 s per shot, hard cuts, no whoosh, push-ins
  on long shots, music always and quiet under the voice (Herodotus levels), natural 1.0x speed.
- **Voice:** Бекет's voice from Herodotus: OpenRouter `heygen/heygen-voice-1-turbo`, voice `bram`, key read from
  `~/herodotus/.env` and never printed. Lively, no tags beyond a rare pause. About 1000 characters per language,
  a few cents.
- **Captions:** keywords only, in the app's colours and font, never full subtitles.
- **Landing:** the new video replaces the sample in the hero frame (muted autoplay, existing "Sound on" button,
  poster frame); the Uruk sample moves down to the "What one topic turns into" section. en and ru get their own file.

## Script draft (English, about 140 words; Russian is a translation in the same beats)
1. Hook (0-6 s): "Want a YouTube channel, but don't want to film yourself? Just type a topic." Caption: TYPE A TOPIC.
2. Team (6-18 s): "Twelve AI cats get to work, like a real newsroom. One finds sources, one writes the script,
   one checks every fact." Captions: 12 AI AGENTS, FACTS CHECKED.
3. Making (18-30 s): "Then they record the voiceover, pick archive photos and maps, and edit the whole video."
   Caption: VOICE + EDIT.
4. Result (30-44 s): "A couple of hours later: a finished video, a Short, two thumbnails, titles and tags.
   One click uploads it to YouTube." Captions: VIDEO + SHORT + THUMBNAILS, 1-CLICK UPLOAD.
5. Why buy (44-60 s): "No camera, no microphone, no editing. With free AI models a video costs nothing.
   Ninety-eight dollars once, no subscription. Make your first video free." Captions: $0 WITH FREE MODELS, $98 ONCE.

## Left to the builder
Exact shot list, push-in targets, music track (licensed or the app's own bundled music), caption timing,
the Russian wording, the poster frame.

## Risks
- A free-model run can stall on rate limits; then record the stages that finished and rerun only the rest.
- Real waits are long (about two hours for a video); only seconds of them are used, the rest is cut.
- The voice is checked against the delivery rules on the first take before the edit is built on it.
