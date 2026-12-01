---
name: time-in-astana
description: "Always state times in Astana time (UTC+5), e.g. market news releases"
metadata:
  node_type: memory
  type: user
  originSessionId: 24289ffe-f3a8-4c5d-8071-31f49f51d861
  modified: 2026-11-06T13:25:00.236Z
---

User wants all times given in Astana time (Kazakhstan, UTC+5, no DST). Convert market events (NFP, FOMC, US open) to Astana time first; other zones optional.

**Why:** user is in Kazakhstan and trades news (gold/XAUUSD); MSK/ET times force them to convert.
**How to apply:** lead with Astana time in every reply that mentions a time. Example: NFP 8:30 ET = 18:30 Astana in winter (EST), 17:30 in summer (EDT).
