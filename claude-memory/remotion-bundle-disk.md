---
name: remotion-bundle-disk
description: Each Remotion bundle()/render copies the whole public dir (4.4 GB) to TEMP; this filled drive C on 2026-11-13. Use a slim public dir and delete bundles
metadata:
  node_type: memory
  type: project
  originSessionId: 2220a5fb-99d2-4181-a7d0-b53b33871e06
  modified: 2026-11-12T19:33:41.680Z
---

On 2026-11-13, stills and render runs for Short 1 v4 filled drive C to 0 GB. Each `bundle()` in `proj/aces` copies the whole `public/` folder (about 4.4 GB) into `%TEMP%\remotion-webpack-bundle-*`. Seven runs left about 28 GB behind.

**Why:** `public/` holds every video's cut clips. The copies stay in TEMP after the run.

**How to apply:**
- Render Shorts from a slim public dir: `proj/aces/public_s47` holds s47, tp_arch, fonts, shorts/noise.png, maps and a real copy of cesium. Remotion cannot symlink a junction (EPERM).
- Point the run at it with `--public-dir=public_s47` or `PUB=public_s47 node tp/stills_s47.mjs`. That script deletes its bundle at the end.
- After any render session, delete stale `remotion-webpack-bundle-*` folders in TEMP. They are regenerable cache, not the owner's files.

Related: [[herodotus-history-channel]].
