---
name: herodotus-video-marines-diaries
description: "Long video 'What Japanese Soldiers Wrote About the Marines' (code mar, tp/mar), started 2026-11-19 on Бекет's pick from the idea list; pipeline cloned from pd"
metadata:
  node_type: memory
  type: project
  originSessionId: 2220a5fb-99d2-4181-a7d0-b53b33871e06
  modified: 2026-11-19T15:54:10.632Z
---

Бекет picked this topic from the 12-idea list on 2026-11-19 ("What Japanese Soldiers Wrote About the Marines. Давай это"). Thumbnail idea from him: a Japanese soldier in the centre, a menacing American (Marine) behind.

- Folder `tp/mar/`: narr.py (7 parts hook c1-c5 end, 47 VO blocks, bram via tp/tools/tts_bram.py, join_vo.py 1.1x, align.py), edl.py (115 shots), build.py (writes proj/aces/tp/mar_edl.json, clips to proj/aces/public_s47/mar/), mk_mar_tsx.py (Mar.tsx cloned from Pd.tsx, theme "Captured Diary", chapter tag "DOCUMENT n / CAPTURED. TRANSLATED."), chk.py (stills), render_full.sh (bundle with --public-dir=public_s47), mix.py, sources.md. Upload text `tp/final/What_Japanese_Soldiers_Wrote_upload.txt`.
- Sources are real translations quoted in US official histories (HyperWar), the XIV Corps G-2 Guadalcanal diaries (Blair), TIME 1945 (Saipan orderly), NARA blog on captured records. Shibasaki's "million men" line and the Goering "Mustangs" line could not be sourced, so they are not used.
- Film: tp/mar/dl (GU1, GU4 Guadalcanal; EN Eniwetok; SA, SF, SB Saipan; GM, GL Guam; OK Fleet That Came to Stay) plus tp/japan/dl/IW. GU1, SA, SF, SB, GM, GL have a burned-in RTC timecode at the bottom: build.py crops the top 74%.
- Mistake made and fixed: the copied build.py first wrote to pd_edl.json and overwrote the Patton video's edit; it was regenerated with `tp/pd/build.py nocut`. When cloning a pipeline, change every output path first.
- Wikimedia upload host returned 429 for hours on 2026-11-19. Workaround that works: `https://commons.wikimedia.org/w/thumb.php?f=<File_name>&w=1800` (served by the commons host). Never leave a retry loop writing into img/ running: it overwrote good files with 429 pages.
- 2026-11-19 DONE draft: final `tp/final/What_Japanese_Soldiers_Wrote_About_the_Marines.mp4` (7:38, -14.1 LUFS), preview and two thumbnails in `tp/final/marines/` (thumbnail toolkit `tp/mar/thumb/`: build.py duotone + hand-traced mask, page.py, shot.sh). No map scene in this video. Waiting for Бекет's edits.

See [[herodotus-videos-12-13]], [[herodotus-history-channel]], [[herodotus-title-safe-words]].
