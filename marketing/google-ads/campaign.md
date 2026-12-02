# Google Ads: первая кампания The Smartest Cat AI

Составлено 2 декабря 2026. Тексты объявлений на английском, пояснения на русском. Длина каждой строки посчитана скриптом и проверена на лимиты Google.

## Настройки кампании

| Параметр | Значение |
|---|---|
| Название | GOOG_Search_US_AIVideo_98_2026-12 |
| Тип | Search (только поиск). Цель: Sales |
| Сети | Search Partners выкл., Display Network выкл. |
| AI Max и broad match | выкл. |
| Авто-применение рекомендаций | выкл. (Recommendations, Auto-apply) |
| Страна | United States. Location options: Presence (люди, которые находятся в США) |
| Язык | English |
| Устройства | Mobile −100% на первые 2 недели: программа только для Windows. Потом можно проверить телефон отдельно |
| Ставки | Manual CPC, потолок $1.50 за клик на старте. После 15+ конверсий перейти на Maximize Conversions |
| Бюджет | Предложение: $20 в день, 14 дней (около $280). Это тест, а не прогноз |
| Final URL | https://smartest-cat.pages.dev/en/ |
| Final URL suffix (на уровне кампании) | `utm_source=google&utm_medium=cpc&utm_campaign={campaignid}&utm_content={adgroupid}&utm_term={keyword}` |
| Auto-tagging (gclid) | вкл. (Admin, Account settings) |
| Конверсии | Импорт из GA4: `begin_checkout` (клик «Buy») как Primary. Если Whop передаёт `purchase` в GA4, то `purchase` становится Primary, а `begin_checkout` Secondary |

## Сколько можно платить за клик

Продажа $98, после комиссии Whop остаётся примерно $93 (точный процент комиссии смотрите в Whop). Окупаемость = $93 × доля покупок среди кликов.

| Покупают из 100 кликов | Безубыточная цена клика |
|---|---|
| 0.5 | $0.47 |
| 1 | $0.93 |
| 2 | $1.86 |
| 3 | $2.79 |

**MISSING:** реальная цена клика по этим словам. Её покажет Keyword Planner в вашем аккаунте (Tools, Keyword Planner, Get search volume and forecasts). Пришлите мне цифры, я пересчитаю ставки.

## Ad group structure

- **AG1 AI YouTube video generator**: "ai youtube video generator", "ai video generator for youtube", "ai youtube video maker", [ai youtube video creator], [ai youtube video generator] → RSA1
- **AG2 Faceless YouTube**: "faceless youtube video maker", "faceless video generator", "faceless youtube channel software", "ai faceless video", [faceless youtube ai] → RSA2
- **AG3 History and documentary videos**: "ai documentary maker", "ai documentary video generator", "history video generator", "ai history video maker", [documentary video maker ai] → RSA3

Кавычки = Phrase match, квадратные скобки = Exact match. Так их и вставлять в Google Ads.

## Negative keywords

Campaign-level (Phrase match):

- free
- download free
- apk
- android
- iphone
- ios
- mac
- macbook
- online
- chrome extension
- jobs
- job
- hiring
- salary
- course
- tutorial
- how to
- crack
- torrent
- mod
- capcut
- youtube downloader
- mp3
- reddit

«free» исключён, чтобы не платить за тех, кто ищет бесплатный онлайн-сервис. Через 2 недели можно проверить отдельную группу на «free trial».

Ad-group level (чтобы запросы шли в свою группу):

- AG1 AI YouTube video generator: faceless, documentary, history
- AG2 Faceless YouTube: documentary, history, ideas, niches, examples
- AG3 History and documentary videos: faceless, watch, netflix, full, movie, series

## Sitelinks

| Title (≤25) | Description 1 (≤35) | Description 2 (≤35) | URL |
|---|---|---|---|
| See What You Get (16) | Long video, Short, thumbnails (29) | Everything from one topic (25) | https://smartest-cat.pages.dev/en/?s=out#out-h |
| Meet the 12 AI Agents (21) | Who writes, checks and edits (28) | The real log of one project (27) | https://smartest-cat.pages.dev/en/?s=team#conveyor |
| Price: $98 Once (15) | Compare with editors and SaaS (29) | No monthly subscription (23) | https://smartest-cat.pages.dev/en/?s=price#price-h |
| Make 1 Video Free (17) | Try it on your Windows PC (25) | Up to 3 minutes, no card (24) | https://smartest-cat.pages.dev/en/?s=trial#trial |
| Questions and Answers (21) | Windows, AI costs, licenses (27) | Updates are free (16) | https://smartest-cat.pages.dev/en/?s=faq#faq-h |

Если Google отклонит ссылки как ведущие на одну страницу, удалите sitelinks: кампания работает и без них.

## Callouts

- No Subscription (15)
- First Video Free (16)
- Free Updates (12)
- Windows 10 and 11 (17)
- Facts Checked vs Sources (24)
- Image Licenses Logged (21)
- One-Click YouTube Upload (24)

## Structured snippet

Header: **Types**. Values: Long videos (11), Shorts (6), Thumbnails (10), Titles (6), Descriptions (12), Tags (4)

## RSA1: AG1 AI YouTube video generator

- Final URL: https://smartest-cat.pages.dev/en/
- Path1: `youtube-video` (13)   Path2: `ai-generator` (12)
- Pinning: нет, все строки без закрепления

Headlines (15, каждая ≤30):

1. AI YouTube Video Generator (26)
2. Type a Topic, Get a Video (25)
3. $98 Once, No Subscription (25)
4. Make Your First Video Free (26)
5. Script, Voice and Edit by AI (28)
6. 12 AI Agents Make One Video (27)
7. Facts Checked Against Sources (29)
8. Archive Photos With Licenses (28)
9. A Short and Thumbnails Too (26)
10. Windows 10 and 11 App (21)
11. No Camera or Mic Needed (23)
12. About $0.50 of AI per Video (27)
13. One-Click Upload to YouTube (27)
14. Long Video, Short and Titles (28)
15. The Smartest Cat AI (19)

Descriptions (4, каждое ≤90):

1. Type one topic. The app researches, writes, fact-checks, narrates and edits the video. (86)
2. $98 once, no monthly fee. Make your first video free before you buy. Windows 10 and 11. (87)
3. Get a long video, a vertical Short, two thumbnails, three titles, a description and tags. (89)
4. Runs on your own OpenRouter account: about $0.50 of AI per video, or $0 on free models. (87)

## RSA2: AG2 Faceless YouTube

- Final URL: https://smartest-cat.pages.dev/en/
- Path1: `faceless` (8)   Path2: `youtube-videos` (14)
- Pinning: нет, все строки без закрепления

Headlines (15, каждая ≤30):

1. Faceless YouTube Video Maker (28)
2. Never Show Your Face or Voice (29)
3. Type a Topic, Get a Video (25)
4. $98 Once, No Subscription (25)
5. Make Your First Video Free (26)
6. AI Writes, Narrates and Edits (29)
7. 12 AI Agents Make One Video (27)
8. Facts Checked Against Sources (29)
9. Real Archive Photos, Licensed (29)
10. A Short and Thumbnails Too (26)
11. Windows 10 and 11 App (21)
12. About $0.50 of AI per Video (27)
13. One-Click Upload to YouTube (27)
14. Each Video Built From Scratch (29)
15. The Smartest Cat AI (19)

Descriptions (4, каждое ≤90):

1. Faceless videos without filming or recording: type a topic and the AI team does the rest. (89)
2. Each video gets its own sources and script, with facts checked. No reused templates. (84)
3. $98 once, no monthly fee. Make your first video free before you buy. Windows 10 and 11. (87)
4. Long video, vertical Short, two thumbnails, titles and tags land in one project folder. (87)

## RSA3: AG3 History and documentary videos

- Final URL: https://smartest-cat.pages.dev/en/
- Path1: `history` (7)   Path2: `documentary` (11)
- Pinning: нет, все строки без закрепления

Headlines (15, каждая ≤30):

1. AI History Video Maker (22)
2. AI Documentary Video Maker (26)
3. Type a Topic, Get a Film (24)
4. Researched From Real Sources (28)
5. Facts Checked Before Voiceover (30)
6. Archive Photos With Licenses (28)
7. Maps, Photos and Subtitles (26)
8. $98 Once, No Subscription (25)
9. Make Your First Video Free (26)
10. 12 AI Agents Make One Video (27)
11. Windows 10 and 11 App (21)
12. About $0.50 of AI per Video (27)
13. A Short and Thumbnails Too (26)
14. AI Frames Marked as AI (22)
15. The Smartest Cat AI (19)

Descriptions (4, каждое ≤90):

1. Type a history topic. The app finds sources, writes, fact-checks and narrates the video. (88)
2. Archive photos come with author and license logged. Painted frames are marked as AI. (84)
3. $98 once, no monthly fee. Make your first video free before you buy. Windows 10 and 11. (87)
4. Get a long video, a vertical Short, two thumbnails, three titles, a description and tags. (89)

## Что смотреть первые 14 дней

- Каждые 2-3 дня: Search terms. Всё чужое (бесплатное, курсы, Mac, телефон) сразу в минус-слова.
- Через 7 дней: группы, где 0 кликов на «Buy» при 60+ кликах, поставить на паузу.
- Не менять бюджет больше чем на 20% за раз.
- Текст объявления и заголовок лендинга должны совпадать: «Type a topic, get a finished YouTube video».
- Никаких обещаний дохода в объявлениях: Google отклоняет «заработай» как get-rich-quick.
