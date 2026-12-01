---
name: herodotus-idea-nagumo-midway
description: "Long-video idea proposed 2026-11-20, \"What Admiral Nagumo Wrote After Midway\" (his own action report, ONI 1947); demand numbers, key quotes, how to read the source"
metadata:
  node_type: memory
  type: project
  originSessionId: 2220a5fb-99d2-4181-a7d0-b53b33871e06
  modified: 2026-11-20T16:29:35.762Z
---

Proposed to Бекет on 2026-11-20 as the next long video (not yet approved). Fits the Patton template: famous name plus the enemy's own file.

- Source: "The Japanese Story of the Battle of Midway", OPNAV P32-1002, ONI, June 1947: full translation of Nagumo's First Air Fleet action report dated 15 June 1942, about 28,000 words, U.S. government, public domain. Online at history.navy.mil (Navy Department Library). curl and the web-fetch agent fail there on a TLS chain error; the built-in browser reads it fine (document.body.innerText).
- Key verbatim lines: "Although the enemy lacks the will to fight..."; "The enemy is not aware of our plans."; "It is not believed that the enemy has any powerful unit, with carriers as its nucleus, in the vicinity."; "We never knew to the end where or how many enemy carriers there were. In other words, we participated in this operation with meager training and without knowing the enemy."; Tone's plane: "The enemy is accompanied by what appears to be a carrier..."; conclusion claims the enemy lost "two of their powerful carriers" (really one, Yorktown). Report times are Tokyo time.
- Demand 2026-11-20: "midway japanese perspective" top 19.7M (Yarnhub, Montemayor animations), 3rd 9.8M, median 154K; "nagumo midway report" median 133 (no one does the document). Google Trends rising "dick best ww2 pilot".
- Footage in hand: tp/japan/dl/MW.mp4 (Ford, colour). Short s72 (Dick Best) can point to it.

See [[herodotus-content-plan-2026-11]], [[herodotus-channel-performance]], [[herodotus-treatments]].

2026-11-20, later: Бекет asked for something more clickbait. Proposed instead "What Really Happened to Glenn Miller" (lost 15 Dec 1944, UC-64 Norseman 44-70285 from Twinwood, MACR 10770 at NARA; theories: carburetor icing / weather (TIGHAR, NWWII Museum), RAF Lancaster bomb jettison (navigator Fred Shaw), fisherman's net wreck 1986-87). Demand: top 2.1M (Factinate), 3rd 317K, median 22K; publish around 15 Dec anniversary. His recordings are copyrighted: no Miller music. Checked and dropped: Battle of Los Angeles (top 7.9M but flooded by new AI videos), Mark 14 torpedo (Drachinifel 1.4M, rest tiny), McNair killed by own bombers (median 68), Yamamoto credit fight (median 41), secret POW recordings (flooded, and our similar video got 168).

2026-11-20, later still: Бекет chose "кто сбил ямато" (read as Yamamoto, from the dropped list). DONE same day: tp/yam (pipeline cloned from tp/mar, every output path renamed first), Yam.tsx + TreatYam.tsx via mk_yam_tsx.py, maps proj/aces/tp/maps/YamMaps.tsx (3 maps, PmMap got a noBorders option to hide modern maritime borders), final tp/final/Who_Really_Shot_Down_Yamamoto.mp4 (6:26, -14.1 LUFS), thumbnails and upload text in tp/final/yam and tp/final/Who_Really_Shot_Down_Yamamoto_upload.txt. No Commons portrait of Rex Barber exists: used the mission group photo and his museum uniform (CC0).
