---
name: smartest-cat-ai
description: Make documentary YouTube videos and Shorts with The Smartest Cat AI desktop app (Windows). Use when the user asks to make, queue or batch-produce videos about a topic with The Smartest Cat AI, or to collect the finished video files, thumbnails, captions and upload texts it produced.
---

# The Smartest Cat AI

The Smartest Cat AI is a Windows desktop app with a team of AI agents that researches a topic, writes and fact-checks
a script, finds archive pictures, records the narration and renders a 16:9 video plus vertical Shorts. This skill
drives the installed app from the command line. It never needs API keys from you: the user sets them up in the app.

## Before you start

1. The app must be installed and set up once by the user (licence, AI provider key, voice). Check for the program:
   `%LOCALAPPDATA%\Programs\SmartestCatAI\SmartestCatAI.exe` (or the folder the user chose during installation).
   If it is missing, tell the user to install the app first. Do not install it yourself.
2. The app must stay open while it works. Videos take several minutes each; on the free team a 6-minute video may
   pause at the daily free limit and continue by itself at 00:05 UTC.

## Queue videos

Run the program with one `--make` per topic. If the app is already open, the topics go into its queue; otherwise it
starts and queues them. The queue runs on autopilot (no review steps).

```powershell
& "$env:LOCALAPPDATA\Programs\SmartestCatAI\SmartestCatAI.exe" --make "Why the Titanic lookouts had no binoculars" --minutes 6 --language English --shorts 2
```

Options (all optional; the queue's saved defaults are used otherwise):

| Flag | Meaning |
| --- | --- |
| `--make "topic"` | A video topic, at least 8 characters. Repeat for several videos. |
| `--minutes N` | Length of the long video, 1 to 30 (default 6). |
| `--language L` | Narration language: English, Spanish, Portuguese, German, French, Italian, Russian, Turkish, Hindi, Indonesian, Japanese, Korean. |
| `--shorts N` | Vertical Shorts per video, 1 to 5; `0` for none. |
| `--budget USD` | Spending limit per video on paid models. |

Write specific topics with a clear question or angle; the app's producer turns each into a documentary angle.

## Check progress

The queue is saved as JSON at `%APPDATA%\The Smartest Cat AI\queue.json`:

```json
{ "items": [ { "id": "a1b2c3d4", "topic": "...", "projectId": "2026-11-29-07e250", "status": "working" } ], "running": true }
```

`status` is `waiting`, `working`, `done` or `error` (then `error` holds the reason). Poll it every minute or two at
most; do not restart the app while a video is `working`.

## Collect the results

Each video is a folder in the projects folder, by default `Documents\The Smartest Cat AI\<projectId>\`
(the user can move it in Settings; read `projectsDir` in `%APPDATA%\The Smartest Cat AI\settings.json`):

- `out\video.mp4`: the long 16:9 video
- `out\short.mp4`, `out\short_2.mp4` ...: the vertical Shorts (word-by-word captions)
- `out\thumb_A.png`, `out\thumb_B.png`: two thumbnail options
- `out\captions.srt`: captions for YouTube
- `out\upload.txt`: titles, description with chapters, tags, sources and the picture and music credits
- `sources.md`: the research sources with quotes
- `project.json`: everything above as data (`status` is `done` when finished)

Report the paths to the user. Do not upload or post anything yourself: uploading to YouTube, TikTok or Instagram is
done by the user in the app (Upload button), where they review titles, the AI disclosure and visibility first.

## Rules

- Never read, print or copy API keys or licence keys from the app's files.
- Do not edit `settings.json`, `queue.json` or `project.json`; use the command line and let the app write them.
- Tell the user the finished videos should be watched before publishing: the team checks facts against its sources,
  but a human review is still needed.
