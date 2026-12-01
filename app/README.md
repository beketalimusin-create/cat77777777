# The Smartest Cat AI

A visual office of AI agents that make documentary videos for YouTube. Twelve agents research, write, fact-check, storyboard, find images, illustrate, narrate, edit, check and package a video. You approve the angle, the script, the images and the final cut. Videos are rendered on your own computer.

## What you get from one project

- `out/video.mp4`: 16:9 documentary, 1080p, voice + music, about -14 LUFS
- `out/short.mp4`: vertical Short cut from the opening (optional)
- `out/thumb_A.png`, `out/thumb_B.png`: two thumbnails for an A/B test
- `out/upload.txt`: three titles, description, chapters, sources, image and music credits, tags, and the YouTube "AI use" answer
- `out/captions.srt`: captions
- `sources.md`: every source with exact quotes and links

## The team and default models

Every agent uses the cheapest model that holds its job, each from a different provider, all through one OpenRouter key. Click a desk to change its model; prices load live from OpenRouter.

| Agent | Job | Default model |
|---|---|---|
| Maya, Producer | Plans, checks every result, sends work back | anthropic/claude-haiku-5.5 |
| Theo, Researcher | Primary sources with exact quotes | perplexity/sonar |
| Lena, Scriptwriter | Narration from the research only | moonshotai/kimi-k2.5 |
| Omar, Fact-checker | Names, dates, numbers, quotes | z-ai/glm-5.3-flash |
| Ivy, Storyboarder | What the viewer sees on every line | mistralai/mistral-small-2603 |
| Sam, Archivist | Free-licence images, checked by eye and licence | xiaomi/mimo-v2.6-flash |
| Kai, Illustrator | Labelled illustrations when no real image exists | google/gemini-3.1-flash-lite-image |
| Bram, Narrator | Voice-over | heygen/heygen-voice-1-turbo |
| Nia, Sound mixer | Music bed, ducking under the voice | runs locally |
| Rui, Video editor | Edit and render | runs locally (Remotion) |
| Ada, Quality check | Looks at stills for problems | nvidia/nemotron-3.5-super-vl:free |
| Leo, Packaging | Titles, description, chapters, thumbnails | deepseek/deepseek-v4.1-flash |

Typical model cost for an 8-minute video: well under $1 when archives provide the images. AI illustrations need at least $1 on your OpenRouter balance.

## Requirements

- Windows 10 or 11, 64-bit, 8 GB RAM or more, 3 GB free disk
- An OpenRouter account with credits (openrouter.ai)
- Internet connection for the models and image archives (rendering itself runs offline)

## Developing

```
npm install
npm run video:bundle      # bundle the Remotion templates into resources/video
npm run dev               # run the app
npm run release:prepare   # bundle templates + copy Chrome Headless Shell for packaging
npm run build:win         # installer in dist/
```

Automated end-to-end check (uses real models, costs a few cents):

```
set AGENT_STUDIO_KEY=sk-or-...
set AGENT_STUDIO_AUTOTEST=Why the Titanic's lookouts had no binoculars
set AGENT_STUDIO_AUTOTEST_DIR=C:\temp\e2e
npx electron .
```

## Project layout

- `src/main`: engine (stages, agents, OpenRouter client, image archives, rendering, licence)
- `src/renderer`: the office UI
- `video/src`: Remotion templates (documentary, Short, thumbnail)
- `../license-server`: Cloudflare Worker that checks Whop licence keys
