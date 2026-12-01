---
name: tts-openrouter-heygen
description: "Alternative TTS Бекет chose on 2026-11-17, HeyGen voice via OpenRouter, voice \"bram\"; key lives in ~/herodotus/.env"
metadata:
  node_type: memory
  type: reference
  originSessionId: 2220a5fb-99d2-4181-a7d0-b53b33871e06
  modified: 2026-11-17T12:50:37.685Z
---

Бекет tested cheaper TTS models than ElevenLabs (v4 costs $80 per 1M characters; this one about $15 per 1M) and on 2026-11-17 told me to use:
- OpenRouter model `heygen/heygen-voice-1-turbo` (listed under `/api/v1/models?output_modalities=speech`; also exist `heygen/heygen-voice-1` and a `:free` variant)
- voice `bram`
- key: `OPENROUTER_API_KEY` in `C:\Users\Админ\herodotus\.env` (also `TTS_MODEL`, `TTS_VOICE` there). Read it from the file, never print it, never copy it into memory or chat.

**Why:** he wants to cut voice cost; ElevenLabs connector also kept dropping out of sessions.
**How to apply:** for new voiceovers use this model and voice unless he says ElevenLabs; the rest of the pipeline (align.py word timings, mix.py, Shorts at 1.25x) stays the same. Check [[herodotus-voice-delivery]] rules on the first take and tell him if the delivery falls short. Supersedes the voice line in [[herodotus-edit-style]] only for the voice engine.
