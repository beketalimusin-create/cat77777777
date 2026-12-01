---
name: herodotus-maps
description: "APPROVED map standard for every Herodotus video: Cesium 3D globe flyover + MapLibre 3D terrain front map in Remotion, with period borders and who held what"
metadata:
  type: feedback
---

Бекет, 2026-11-11. First rejected flat d3 maps ("уебищные карты, тупо лист, кривая линия и текст"). Then APPROVED the Arracourt sample (tp/final/Map_sample_Arracourt.mp4): "вот это грамотно, нравится, теперь все видео где нужна карта юзай именно эти технологии".

**Why:** placeholder maps kept shipping; this stack finally matched what he wants.

**How to apply (every video with a map):**
- Remotion scenes in proj/aces/tp/maps/: CesiumFly.tsx (globe flyover, Natural Earth II rasters, runtime-loaded Cesium, render with --concurrency=1) handing off to FrontMap.tsx (MapLibre 4.7.1, OpenFreeMap vectors, AWS terrarium terrain x2.4 + hillshade, period styling, no modern roads). MapDemo.tsx shows the crossfade. Copy and adapt per video, do not rebuild from scratch.
- Overlays: NATO unit symbols, tapered animated arrows (geo.ts arrowPoly), knocked-out markers, fog, captions, legend, attribution.
- Always period borders and control: Axis-held red tint, liberated blue tint, annexed land hatched, front line labelled APPROXIMATE, borders of 1937 only where unchanged, vector lines (not raster) on the globe. Data builder tp/maps/geo/build_geo.py (shapely + PIL) writes proj/aces/tp/maps/data/*.json and public/maps/held_overlay.png; redo the front line per video date.
- Show a ~1 minute sample when the map setup is new for a video. See [[herodotus-visual-quality]].
