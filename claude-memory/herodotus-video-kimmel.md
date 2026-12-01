---
name: herodotus-video-kimmel
description: "Long video \"Why Was Admiral Kimmel Blamed for Pearl Harbor?\" (tp/kim) finished 2026-11-22 for the 2 Dec slot; pipeline, sources, files"
metadata:
  node_type: memory
  type: project
  originSessionId: 2220a5fb-99d2-4181-a7d0-b53b33871e06
  modified: 2026-11-22T18:47:29.873Z
---

Made 2026-11-22 when Бекет said "Давай новое длинное видео". Took the plan's 2 Dec slot (Pearl Harbor warnings) and gave it the Patton formula: famous name plus the Navy's own files.
- Final: tp/final/Why_Was_Kimmel_Blamed_for_Pearl_Harbor.mp4 (7:09, -14.0 LUFS, 1.7 GB). Upload text with chapters: tp/final/Why_Was_Kimmel_Blamed_for_Pearl_Harbor_upload.txt. Phone preview, two thumbnails (BLAMED, SCAPEGOAT?) and check sheet in tp/final/kimmel/.
- Pipeline tp/kim cloned from tp/fuel (narr, edl, build, mk_kim_tsx, prep.sh, render_full.sh, mix, thumb/). Remotion: proj/aces/tp/Kim.tsx (theme "Signal Room", navy and signal orange), TreatKim.tsx, KimKinds.tsx, maps/KimMaps.tsx (3 maps; points east of 180 written as lon+360).
- align.py needs ~/herodotus/.venv/Scripts/python.exe (faster-whisper lives there, not in system Python).
- Sources: ibiblio PHA transcripts (Hart Exhibit 8 war warning, Army Pearl Harbor Board, Hewitt findings 34-35, Layton's Diamond Head testimony), NPS timeline, Wikipedia for Senate 52-47 and Nimitz 1964. Bullet quote attributed to Layton's memoir. Full list tp/kim/sources.md.
- Footage: PH (NARA 428-NPC-1730), D7 "December 7th" 1943 (recreations credited as such), KT Universal Newsreel 14 Jan 1946 Kimmel testifies, BN, WV salvage, RAD Army radar film.
- 2026-11-22 Perplexity and Firecrawl both returned 401 (bad keys); WebSearch worked.
- Waiting on Бекет's edits. See [[herodotus-content-plan-2026-11]], [[herodotus-video-fuel]].
