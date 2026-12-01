---
name: motion-skills-2026-11-17
description: "Drawing/animation skills (bang-motion, vox-director, vox-explainer, huashu-art-motion, claude-drawing): what each is for on Herodotus; originally four Бекет had installed on 2026-11-17 (bang-motion, vox-director, huashu-art-motion, claude-drawing) and what each is good for on Herodotus"
metadata:
  node_type: memory
  type: reference
  originSessionId: 2220a5fb-99d2-4181-a7d0-b53b33871e06
  modified: 2026-11-17T17:39:33.845Z
---

Installed from GitHub into `~/.claude/skills/` on 2026-11-17 at Бекет's request (code checked first: keys only from env for their own services, ffmpeg subprocess calls, no exfiltration):
- `bang-motion` (bangtutorial): cinematic HTML+GSAP(+Three.js) motion graphics, "anti-PPT" rules, explainer styles incl. visual journalism; renders to MP4.
- `huashu-art-motion` (alchaincyf): animation grammars (3b1b, Vox, Kurzgesagt, whiteboard, kinetic type, finance chart), art-style recipes. Needs uv + ffmpeg + Playwright Chromium. Its TTS (ByteDance openspeech) needs its own keys; we use bram instead.
- `claude-drawing` (cloveric, folder renamed from claude-drawing-skill, frontmatter name changed from "claude绘图" to ASCII): procedural painting in code, 83 styles incl. blueprint, pencil sketch, da Vinci notebook, X-ray, linocut, letterpress. numpy + Pillow present.
- `vox-director` (Alisa0808): Vox-style collage video pipeline built on Atlas Cloud AI image/video generation (needs ATLASCLOUD_API_KEY, paid). AI imagery conflicts with the channel's real-footage rule, so use only its collage/beat ideas.

- `vox-explainer` (CK42BB, MIT, installed 2026-11-30, text only, no code): Vox explainer pipeline on Atlas Cloud (Seedream keyframes, Gemini Omni Flash animation, xAI TTS, MiniMax music, ffmpeg); ~$3-8 per minute, needs ATLASCLOUD_API_KEY. For Herodotus use only its script beats, Vox arc and style guide: its AI imagery breaks the real-footage rule.
- 2026-11-30: bang-motion and claude-drawing checked against GitHub HEAD, both current (only our ASCII name in claude-drawing's SKILL.md differs).

**Why:** Бекет wants animations that stop looking like "a fifth-grader in Paint" ([[herodotus-visual-quality]]).
**How to apply:** for reconstructions, diagrams and illustrations in long videos, reach for these first, still labelled "RECONSTRUCTION"/"ILLUSTRATION"; channel footage rules win.
