---
name: sound-tools
description: Installed sound tools for Herodotus videos: earshot MCP (SFX bank, sync/mix critique) and tp/tools/openverse.py (CC audio/image search)
metadata:
  type: reference
---
- earshot (github.com/Leonxlnx/earshot), installed 2026-11-15 via `uv tool install "earshot[mcp] @ git+..."`, exe at C:\Users\Админ\.local\bin\earshot.exe, registered as user-scope MCP server "earshot" (EARSHOT_THREADS=3). Bank of 252 code-rendered SFX (`earshot sfx list/render`), `kit` for a film's effects, `timeline`/`critique`/`sheet` to check sound vs picture sync and mix. Models (~1.1 GB) in ~/.cache/earshot/hf.
- tp/tools/openverse.py: official Openverse API, no key, only CC0/PDM/BY/BY-SA (YouTube-safe). `get` writes CREDITS.txt next to the file; CC BY credits go in the video description. The Pipeworx Openverse gateway was skipped (adds ~30 extra tools incl. remember/recall).
- "RealSFX" asked for by the owner was not found anywhere; ask for a link if it comes up again.
Related: [[herodotus-videos-12-13]]
