---
name: herodotus-edit-style
description: "How Бекет wants Herodotus History videos cut and voiced, from direct feedback on the Captured video"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 2220a5fb-99d2-4181-a7d0-b53b33871e06
  modified: 2026-11-12T20:13:06.951Z
---

Cut per phrase: 1-3 s hard cuts from word-level timings, every shot matching the words, built for "ADHD" viewers. No whoosh on cuts. Music always, ducked under the voice. Speed: natural 1.0x, no speed-up (Бекет 2026-11-06: "через чур быстро", overrides the old 1.25x rule). Long film/photo shots get a hard punch-in halfway to keep the rhythm. Voice: ElevenLabs Usman K (voice_id 2hrkz1eEwKRkbRmFzNGN, eleven_v4).

Music level: lowered twice on Бекет's feedback (2026-11-05): first 30% because it covered the voice, then another 20%. Shorts `mix.py` now targets -25.5 LUFS before ducking (was -20.5, then -23.6), long-video `mix_full.py` uses factor 0.28 (was 0.5, then 0.35). Never raise these without being asked; I cannot hear the mix, so numbers are the only guard.

Shorts v4, 2026-11-13: Бекет asked for voice and picture at 1.25x on Short 1. This applies to the Shorts only; long videos stay at 1.0x. He also asked for music 20% lower again, so the Shorts music target is now -27.4 LUFS before ducking (tp/s47/mix.py). The whole silent render is sped up together with the voice (setpts/atempo) so nothing drifts.

No endings that send viewers elsewhere: no "the full story is on this channel" in the voice and no FULL VIDEO card (Бекет, 2026-11-05: if the video is not there it is a lie and draws negative comments). End a Short on the payoff of its own story.

**Why:** Бекет rejected the first auto-assembled cut ("голос не сходится с видео", no dynamics) and objected to a whoosh on every cut.

**How to apply:** use word timings plus a per-phrase edit list, not paragraph timing with tag-based footage. Pipeline lives in `tp/edit/hook_edl.py`, `tp/edit/edl_rest.py`, `proj/aces/tp/EditHook.tsx`. See [[herodotus-history-channel]].
