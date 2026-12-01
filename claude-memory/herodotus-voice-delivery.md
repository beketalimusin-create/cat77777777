---
name: herodotus-voice-delivery
description: "Бекет's rule for narration delivery: no whispering, expressive but not overacted, lively not robotic"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 2220a5fb-99d2-4181-a7d0-b53b33871e06
  modified: 2026-11-05T22:38:11.914Z
---

No whispering in narration, ever: no `[whispers]` tag (Бекет had asked before, repeated 2026-11-06 after the Goering video). He also called the Goering read "через чур наигранный": heavy audio tags (`[whispers]`, `[deep voice]`, `[dramatically]`, `[sarcastic]`, `[slowly]` on many lines) made it theatrical. He wants expressive, not overacted ("выразительность и переигранность разные вещи"), and still lively, not a flat robotic monologue.

**Why:** the overacted Goering voice made him order a full re-voice of a finished 13-minute video.

He then clarified (same day): keep the lines where the voice is genuinely expressive. So the Goering v2 voice is spliced per line by `tp/goering/splice.py`: lines tagged sarcastic, curious, urgently or dramatically come from the v1 take, the rest from a tag-free v2 take (`voice_text2.py`, `voice2/`).

**How to apply:** get liveliness from the writing (short sentences, questions, natural pauses, conversational phrasing) and from the voice's own read, with at most rare light tags like `[pause]`; never whispers, deep voice or stacked drama tags. Test one part first and compare it with the Captured narration, which had no tags and was accepted. See [[herodotus-edit-style]].
