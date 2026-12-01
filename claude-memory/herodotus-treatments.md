---
name: herodotus-treatments
description: "Бекет wants weak footage/photos shown small inside real objects (desk, projector, loupe...), 11 Remotion treatments in proj/aces/tp/Treat.tsx, first used in the Marines video 2026-11-20"
metadata:
  node_type: memory
  type: project
  originSessionId: 2220a5fb-99d2-4181-a7d0-b53b33871e06
  modified: 2026-11-19T19:07:54.428Z
---

On 2026-11-19 Бекет asked: never stretch poor-quality film or photos full screen; put them into an old photo print on an officer's desk, animated as if examined, and similar "real object" treatments. He approved the desk sample and then asked to use all 11 ideas in the Marines video.

- Code: `proj/aces/tp/Treat.tsx` exports `TREAT` (kinds proj, movi, dark, desk, loupe, neg, tri, fold, wall, yank, optic). `tp/mar/mk_mar_tsx.py` merges it into KINDS of Mar.tsx. Shots in edl.py: `K(anc, 'desk', src=..., ss=...)`; photo kinds use `file=` plus `bg=1` so the credit shows; `tri` takes `srcs=[[src, ss], ...]` (build.py cuts `v{i}_{k}.mp4`).
- Props: `tp/treat/` (src downloads, mk_props.py builds `public_s47/mar/props/`). Standalone sample composition `deskcard` (DeskCard.tsx). Slim bundle trick: a public dir with only the needed folders plus fonts.
- Props are real photos only (Commons via thumb.php), credits in the upload text (several are CC BY / BY-SA and need attribution). A newspaper treatment must use a real period page about the same event (Yank 6 Apr 1945 "Iwo: D+8" was found; Commons hosts many 1945 Yank PDFs, render pages with thumb.php?f=...pdf&page=N).
- Told him honestly: this does not guarantee beating Content ID; public domain status is the real protection.

See [[herodotus-video-marines-diaries]], [[herodotus-visual-quality]].
