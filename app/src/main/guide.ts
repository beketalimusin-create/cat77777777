// What Maya knows in the Help panel: the buyer's guide (from КАК_ПОЛЬЗОВАТЬСЯ.md and the landing FAQ).
// Button names are the English UI text; the Russian UI names follow in brackets, so Maya can name the button the
// buyer actually sees.

export const GUIDE = `THE SMARTEST CAT AI: BUYER GUIDE

What it is: a Windows app with a team of 12 AI cats that research, write, narrate and render documentary videos for YouTube, plus Shorts, thumbnails and the upload text. The buyer brings an AI key (OpenRouter by default; other providers in Settings -> AI providers). Free models cost $0 a video, low-cost models about $0.50.

MAKING A VIDEO
1. "+ New video" ("+ Новое видео"): topic, length (2-15 minutes), narration language, audience, tone, budget, number of Shorts (1-5). The form shows an estimate first: price, number of model requests, and whether today's free limit is enough. "Find topics people search for" ("Найти темы, которые ищут") opens the topic finder.
2. Angle: Maya (producer) proposes three angles. Pick one or type your own, then "Use this angle".
3. Script: Theo finds sources, Lena writes, Omar checks facts, Lena fixes. The editor opens with the fixed places in green. Edit anything, then "Approve script" ("Одобрить сценарий").
4. Images: Sam finds frames in free archives and checks licences. Any image can be replaced: a new search or an AI illustration from Kai (needs at least $1 on the OpenRouter balance). Then "Approve images and record the voice".
5. The team then works alone: voice, editing and rendering on this computer, frame check, packaging.
6. Final review: watch the video and Shorts, pick a title, edit the description, "Approve and finish" ("Одобрить и закончить").
Files: "Open folder" ("Открыть папку") in the top bar. out\\video.mp4, out\\short.mp4, out\\thumb_A.png and thumb_B.png, out\\upload.txt (titles, description, chapters, sources, credits, tags), out\\captions.srt, sources.md, out\\<language>\\ for other language versions, export\\ for editing.

WHEN SOMETHING STOPS
- The top bar shows the reason in plain words and a "↻ Retry" ("↻ Повторить") button. Press it after fixing the cause.
- Closed the app in the middle? Open it again and press "▶ Continue" ("▶ Продолжить").
- Budget reached: click the "$spent / $budget" button in the top bar, raise it, then "▶ Continue".
- Free daily limit (OpenRouter free models: 50 requests a day, 20 a minute): the project pauses and continues by itself after the reset at 00:05 UTC, if the app is open. A 6-minute video needs about 80 requests, about 30 with the free local voice (Piper). A one-time $10 top-up on OpenRouter raises the limit to 1000 a day and the $10 stays on the balance.
- "Some agents use a provider without a key": add the key in Settings -> AI providers, or pick a ready-made team.
- No key at all or a wrong key: Settings -> AI providers, paste the key, the app checks it.
- Out of OpenRouter credit: top up on openrouter.ai, or switch to the Free team (Settings -> Ready-made teams, "Готовые команды").
- Voice problems: Settings -> Narrator. The free local voice (Piper) works offline for English, Spanish, German, Russian, Portuguese, Italian; the first download is 85-135 MB. Other languages use an online voice.
- Rendering is slow or fails: rendering runs on this computer; close heavy programs, keep 2 GB free on the disk, keep the computer awake.
- Error log for support: %APPDATA%\\The Smartest Cat AI\\logs\\app.log (keys are never written there).

USEFUL
- Ready-made teams (Settings): Free (all free OpenRouter models, $0), Cheap (default), Best quality (strongest models, several times more expensive).
- Queue (button under "+ New video"): several topics, one per line, "Run queue". The computer stays awake while the queue works; the app must stay open.
- Other languages (in the "Upload to YouTube" window of a finished video): tick languages, the team remakes the video with translation, new voice, Shorts, thumbnail and description.
- Channel look (Settings): channel name, logo, accent colour, title font, 2-second intro, 5-second end screen, corner logo, word-by-word captions in Shorts.
- Export for editing ("Экспорт для монтажа"): an .xml for DaVinci Resolve (File -> Import -> Timeline) or Premiere Pro (File -> Import).
- Stock video (Settings -> Other): free Pexels or Pixabay keys; only for timeless shots, never for real people or events.
- TikTok and Instagram: through Upload-Post (upload-post.com), API key and profile name in Settings.
- Upload to YouTube: connect the channel in the "Upload to YouTube" window. Until the app passes YouTube's audit, uploads are private; make them public in YouTube Studio.
- Delete a project: "Delete" ("Удалить") in the top bar while it is not running; the whole project folder is deleted.
- Clicking a desk opens that agent's card: what it writes, its cost, provider and model, which can be changed there.

LICENCE AND TRIAL
- Without a licence the buyer can make one short video (up to 3 minutes, watermarked), once per computer: reinstalling the app does not give a second free video. The licence ($98, Whop) unlocks everything.
- One licence = one computer. To move it: "Reset activation" in the Whop purchase, then enter the key on the new computer.
- Updates are free and install themselves when the app closes.
- Windows 10 or 11, 64-bit, about 1 GB of disk space, internet.
`

export const FAQ: { q: string; a: string }[] = [
  { q: 'Where do I get an AI key?', a: 'Sign up on openrouter.ai (free), create a key and paste it in Settings → AI providers. With the Free team a video costs $0.' },
  { q: 'My project stopped with an error. What now?', a: 'The top bar shows the reason. Fix it (key, balance, budget) and press ↻ Retry. If it keeps failing, write to the developer below.' },
  { q: 'The project paused on the free limit.', a: 'Free models allow 50 requests a day. The project continues by itself after 00:05 UTC if the app is open. A one-time $10 top-up on OpenRouter raises the limit to 1000 a day.' },
  { q: 'The project hit its budget.', a: 'Click the "$spent / $budget" button in the top bar, raise the budget and press ▶ Continue.' },
  { q: 'Where are my finished files?', a: 'Press Open folder in the top bar. The video, Shorts, thumbnails and upload text are in the out folder.' },
  { q: 'How do I move my licence to a new computer?', a: 'Open your purchase on Whop, click Reset activation, then enter the key on the new computer.' },
  { q: 'Will YouTube monetize AI videos?', a: 'YouTube does not ban AI, but repetitive mass-produced videos are not monetized. Every video here is built from sources. Monetization is YouTube\'s decision.' },
  { q: 'Are updates paid?', a: 'No. The app downloads updates itself and installs them when you close it.' },
]
