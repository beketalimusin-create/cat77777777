---
name: herodotus-visual-quality
description: "Бекет rejects cartoon drawings and full-screen text on plain backgrounds; text always over visible footage or photos; use footage with overlays, staff maps, photo cards"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 2220a5fb-99d2-4181-a7d0-b53b33871e06
  modified: 2026-11-06T17:19:50.933Z
---

Бекет called the drawn scenes in video 7 (stick-figure envoys with a white flag, flat icon tanks, trucks, soldiers) "детский сад", worse than Paint (2026-11-06).

- 2026-11-17: Бекет again rejected scenes where objects are built from rectangles and circles ("как пятиклассник в пейнте"). Rule: any object (vehicle, body part, book, document) must be a real photo, a detailed code drawing with shading (see tp/pd/vehicles2d) or a simulated image (claude-drawing XRay etc.); plain shapes only for arrows, lines, labels. Check every scene on a contact sheet for this before rendering.

**Why:** Hand-drawn SVG people and vehicles look cheap next to real archival film and break the documentary tone.

**How to apply:** Never draw people or vehicles as simple SVG icons. Show actions with real footage plus telestrator-style overlays (arrows, rings, hit flashes, labels drawn over the film), with staff-map style maps (paper texture, hatched woods, roads, NATO unit symbols), and with cards built from real photos and documents. Abstract data graphics (counters, timelines, dials) are fine if they look polished. Check stills before rendering. See [[herodotus-no-burned-subtitles]].

Second rule, 2026-11-07: Бекет objected to the many full-screen text cards on plain dark backgrounds in video 7 ("не халтурить, а добавить анимацию видео или фото"). Accent text is fine, but always over moving archival footage or a photo, bright enough to see (about brightness .95 with only a light edge vignette; .45 to .66 read as a black screen). In the germans pipeline, `tp/germans/bgmap.py` maps shot index to a source clip, and `Back` in Germans.tsx shows it with a push-in and a small credit at the bottom.
