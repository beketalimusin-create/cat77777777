---
name: herodotus-thumbnail-style
description: "Thumbnail style Бекет likes for Herodotus History: dossier look, real US Army photos, one big face, question in a gold ribbon"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 2220a5fb-99d2-4181-a7d0-b53b33871e06
  modified: 2026-11-18T11:25:40.026Z
---

Бекет's own Göring thumbnail used a dossier look (real detention mugshots, big condensed name, gold ribbon). He asked me to beat it, after rejecting plain Impact-text-on-photo thumbnails. The version that worked (2026-11-10): one big real mugshot print with a paper clip and red stamp, huge Bebas name, gold Oswald ribbon with a question ("WHO HELPED HIM?"), a typewriter kicker with place and date, and a darkened cell-block photo behind.

**2026-11-18, Arracourt video:** he called the old dossier-style thumbnails (several photos, kicker, ribbon, stamp) "полная шляпа, не кликабельные". New set in `tp/thumb16/` (build.py + page.py + shot.sh): one idea per image, 1-2 big words in Anton, depth from real cut-outs (rembg isnet-general-use), tested at 168x94. Ideas: gunsight POV with the number ("75 YARDS"), giant score behind the tank ("43 : 8"), big face plus "BEFORE THE M1". Wikimedia originals return 429: use the standard 1920px thumb URL.

**2026-11-18, How Did Patton Really Die:** he rejected the dark, flat black-and-white set in `tp/thumb17/` ("слабые, максимально некрасивые"). He showed references with rich colour, depth and big readable text. The rebuilt set is in `tp/thumb18/` (build.py + page.py + shot.sh), finals in `tp/final/patton_die/`: the real colour Patton portrait, teal and orange grade, soft edge light, atmosphere, text behind the subject, one bold element (glowing X-ray with "10 MPH", route map with a red X and "ACCIDENT?", giant "1945" behind the wreck). Default to colour and depth, not dark monochrome. rembg with alpha matting cuts people very well; old car photos only cut partly, so let the rear fade into fog.

**Why:** his version had many equal-weight elements (sky, scales, map, two photos) and no curiosity hook; my first tries were flat text over photos.

**How to apply:**
- Build thumbnails as HTML and render with lemo still.mjs from ~/lemo-opuscar, using `--size 1280x720`. Template: tp/thumb8/html/index.html.
- One focal face. A question, not a label. Keep the bottom-right corner clear for the duration badge.
- Use only US government photos. The Mondial and Gallica press portraits are out.
- Follow [[herodotus-title-safe-words]] and [[herodotus-visual-quality]].

**2026-11-12, Germans video:** he called two thumbnails "ужасные". One was an editorial serif pull-quote over a light photo; the other was an uppercase quote over a purple-gradient night frame. Both used palettes dealt by taste-skill (plaster-rose, blush-aubergine). What he kept follows the formula above:
- one big real face;
- a real document from the video with the key line highlighted or circled (Intelligence Bulletin scan, the NUTS message);
- a gold question or answer ribbon;
- or an object metaphor over a real photo (report card with A/F grades).

Don't build thumbnails from a quote on a photo alone. Don't use taste-skill palettes for thumbnails: its gate checks websites, not 1280x720 images.

**2026-11-12, Tiger video:** he wrote "хватит юзать дохуя текста минималистично делай". Thumbnails get one idea and at most 1-2 words, for example a Panzer IV with "TIGER?", or a huge "3" with "AFTER D-DAY". A real chart can carry a thumbnail with no added words. Leave out kickers, subtitles, source lines and name tags on the image itself; credits go in the description.
