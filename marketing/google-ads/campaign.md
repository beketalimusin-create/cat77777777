# Google Ads: первая кампания The Smartest Cat AI

Составлено 2 декабря 2026, версия 2 от 4 декабря 2026 (после внешнего аудита). Тексты объявлений на английском, пояснения на русском. Длина каждой строки посчитана скриптом и проверена на лимиты Google.

## Что изменилось в версии 2

- «free» убран из минус-слов кампании и перенесён в минус-слова групп AG1–AG3. Минус-слово кампании блокирует все группы, и группа на пробную версию не получила бы показов.
- Новая группа **AG4 Free trial**: запросы с «free trial», у продукта бесплатное первое видео.
- Новая группа **AG5 Alternatives**: запросы «альтернатива такому-то сервису» с подпиской. Имена конкурентов только в ключах, в текстах объявлений их нет.
- Длинные запросы добавлены в AG1 и AG3. Связки вроде «ai video generator for history channel» теперь ловит AG3, а не теряются.
- Гео: США, Канада, Великобритания, Австралия, Новая Зеландия (Presence).
- Устройства: телефоны, планшеты и ТВ −100%.
- Цель кампании: только «Покупки», YouTube-цели убраны.
- `trial_download` импортируется в Ads второстепенной конверсией.
- Ставки по ключам вместо одной на всё. Срок теста 30 дней. Новое правило паузы (раздел в конце).
- Минус-слова кампании расширены: генераторы видео другого типа, Linux, фриланс.

## Настройки кампании

| Параметр | Значение |
|---|---|
| Название | GOOG_Search_US_AIVideo_98_2026-12 |
| Тип | Search (только поиск). Цель: Sales |
| Сети | Search Partners выкл., Display Network выкл. |
| AI Max и broad match | выкл. |
| Авто-применение рекомендаций | выкл. (Recommendations, Auto-apply) |
| Страны | United States, Canada, United Kingdom, Australia, New Zealand. Location options: Presence |
| Язык | English (выставить явно после публикации) |
| Устройства | Mobile −100%, Tablet −100%, TV screens −100%: программа только для Windows. Показ только на компьютерах |
| Ставки | Manual CPC, ставки на уровне групп и ключей (таблица ниже). После 15+ покупок перейти на Maximize Conversions |
| Бюджет | $20 в день как потолок. При текущих ставках реальный расход ожидается намного ниже |
| Срок теста | 30 дней |
| Final URL | https://thesmartestcat.com/en/ |
| Final URL suffix (на уровне кампании) | `utm_source=google&utm_medium=cpc&utm_campaign={campaignid}&utm_content={adgroupid}&utm_term={keyword}` |
| Auto-tagging (gclid) | вкл. |
| Цель кампании | только «Покупки» (purchase) |
| Конверсии | `purchase`: Primary. `begin_checkout` и `trial_download`: Secondary, в отчётах, на ставки не влияют |

## Ставки (Manual CPC)

| Группа | Ставка | Почему |
|---|---|---|
| AG1 AI YouTube video generator | $1.00 | общие запросы, рынок дорогой, берём дешёвые показы |
| AG2 Faceless YouTube | $1.50 | |
| AG3 History and documentary videos | $1.50 | самая точная ниша продукта, главная группа теста |
| AG4 Free trial | $1.50 | |
| AG5 Alternatives | $2.50 | люди уже выбирают инструмент и платят за подписку |

## Сколько можно платить за клик

Продажа $98. Whop берёт 2.7% + $0.30 за карту, плюс 1.5% за иностранную карту, плюс 1% при конвертации валюты, $15 за каждый диспут ([docs.whop.com/fees](https://docs.whop.com/payments-and-billing/fees/fees)). Нетто около $95 с карты США, около $92 с иностранной, около $87 с резервом на возвраты. Ниже расчёт от $87.

| Покупают из 100 кликов | Безубыточная цена клика |
|---|---|
| 0.5 | $0.44 |
| 1 | $0.87 |
| 2 | $1.74 |
| 3 | $2.61 |

Ставка $1.50 окупается при конверсии около 1.7%, $2.50 при 2.9%.

## Ad group structure

- **AG1 AI YouTube video generator**: "ai youtube video generator", "ai video generator for youtube", "ai youtube video maker", [ai youtube video creator], [ai youtube video generator], "ai video generator for windows", "ai youtube video maker software", "ai video generator one time payment" → RSA1
- **AG2 Faceless YouTube**: "faceless youtube video maker", "faceless video generator", "faceless youtube channel software", "ai faceless video", [faceless youtube ai] → RSA2
- **AG3 History and documentary videos**: "ai documentary maker", "ai documentary video generator", "history video generator", "ai history video maker", [documentary video maker ai], "ai video essay maker", "documentary script to video", "history youtube video generator", "ai video generator for history channel" → RSA3
- **AG4 Free trial**: "ai youtube video generator free trial", "ai video generator free trial", "faceless video generator free trial", "ai documentary maker free trial", "youtube video maker free trial" → RSA4
- **AG5 Alternatives**: [pictory alternative], [pictory alternatives], [invideo alternative], [invideo ai alternative], [fliki alternative], [autoshorts alternative], [autoshorts ai alternative] → RSA5

Кавычки = Phrase match, квадратные скобки = Exact match. Так их и вставлять в Google Ads.

Общий «text to video» не берём: это запросы про генерацию кадров (Sora, Runway), а продукт монтирует архивные фото и карты.

## Negative keywords

Campaign-level (Phrase match):

- apk, android, iphone, ios
- mac, macbook, linux, chromebook
- online, chrome extension
- jobs, job, hiring, salary, hire, freelance, fiverr, upwork
- course, tutorial, how to
- crack, torrent, mod
- capcut, canva, sora, veo, runway, kling, synthesia, heygen
- open source, github
- youtube downloader, mp3
- reddit

«free» здесь нет намеренно: он стоит в группах AG1–AG3, чтобы AG4 могла показываться.

Ad-group level (чтобы запросы шли в свою группу):

- AG1 AI YouTube video generator: free, faceless, documentary, history, essay, alternative, alternatives
- AG2 Faceless YouTube: free, documentary, history, ideas, niches, examples, alternative, alternatives
- AG3 History and documentary videos: free, faceless, watch, netflix, full, movie, series, alternative, alternatives
- AG4 Free trial: alternative, alternatives
- AG5 Alternatives: free

## Sitelinks

| Title (≤25) | Description 1 (≤35) | Description 2 (≤35) | URL |
|---|---|---|---|
| See What You Get (16) | Long video, Short, thumbnails (29) | Everything from one topic (25) | https://thesmartestcat.com/en/?s=out#out-h |
| Meet the 12 AI Agents (21) | Who writes, checks and edits (28) | The real log of one project (27) | https://thesmartestcat.com/en/?s=team#conveyor |
| Price: $98 Once (15) | Compare with editors and SaaS (29) | No monthly subscription (23) | https://thesmartestcat.com/en/?s=price#price-h |
| Make 1 Video Free (17) | Try it on your Windows PC (25) | Up to 3 minutes, no card (24) | https://thesmartestcat.com/en/?s=trial#trial |
| Questions and Answers (21) | Windows, AI costs, licenses (27) | Updates are free (16) | https://thesmartestcat.com/en/?s=faq#faq-h |

После публикации проверить: (1) не отклонила ли модерация ссылки как ведущие на одну страницу; (2) что при клике параметры стоят перед `#` и страница прокручивается к разделу. Если отклонят, удалить sitelinks или сделать настоящие подстраницы.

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

- Final URL: https://thesmartestcat.com/en/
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

- Final URL: https://thesmartestcat.com/en/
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

- Final URL: https://thesmartestcat.com/en/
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

## RSA4: AG4 Free trial

- Final URL: https://thesmartestcat.com/en/ (без `#trial`: как Google ставит суффикс при наличии `#`, справка прямо не говорит; сначала проверить на sitelinks)
- Path1: `free-trial` (10)   Path2: `ai-video` (8)
- Pinning: нет, все строки без закрепления

Headlines (15, каждая ≤30):

1. Make Your First Video Free (26)
2. Try It Free on Windows (22)
3. AI YouTube Video Generator (26)
4. Type a Topic, Get a Video (25)
5. No Card Needed for the Trial (28)
6. $98 Once If You Keep It (23)
7. No Monthly Subscription (23)
8. 12 AI Agents Make One Video (27)
9. Script, Voice and Edit by AI (28)
10. Facts Checked Against Sources (29)
11. Windows 10 and 11 App (21)
12. First Video Up to 3 Minutes (27)
13. A Short and Thumbnails Too (26)
14. One-Click Upload to YouTube (27)
15. The Smartest Cat AI (19)

Descriptions (4, каждое ≤90):

1. Download the app and make your first video free, up to 3 minutes. No card needed. (81)
2. Type one topic. The app researches, writes, fact-checks, narrates and edits the video. (86)
3. Like the result? Keep it for $98 once. No monthly fee, free updates. Windows 10 and 11. (87)
4. Runs on your own OpenRouter account: about $0.50 of AI per video, or $0 on free models. (87)

## RSA5: AG5 Alternatives

Имена конкурентов только в ключевых словах. В текстах объявлений их нет: Google ограничивает чужие товарные знаки в тексте.

- Final URL: https://thesmartestcat.com/en/
- Path1: `one-time` (8)   Path2: `video-maker` (11)
- Pinning: нет, все строки без закрепления

Headlines (15, каждая ≤30):

1. $98 Once, Not Monthly (21)
2. Video Maker, No Monthly Fee (27)
3. Type a Topic, Get a Video (25)
4. Make Your First Video Free (26)
5. Runs on Your Windows PC (23)
6. Facts Checked Against Sources (29)
7. Archive Photos With Licenses (28)
8. 12 AI Agents Make One Video (27)
9. A Short and Thumbnails Too (26)
10. No Camera or Mic Needed (23)
11. About $0.50 of AI per Video (27)
12. One-Click Upload to YouTube (27)
13. Stop Paying Every Month (23)
14. AI YouTube Video Generator (26)
15. The Smartest Cat AI (19)

Descriptions (4, каждое ≤90):

1. Tired of monthly fees? Pay $98 once and make videos on your own PC. Free updates. (81)
2. Type one topic. The app researches, writes, fact-checks, narrates and edits the video. (86)
3. AI runs on your own OpenRouter account with no markup: about $0.50 of AI per video. (83)
4. Make your first video free before you buy. Windows 10 and 11. Licence for one PC. (81)

## Что смотреть 30 дней теста

- Каждые 2-3 дня: Search terms. Всё чужое (бесплатные онлайн-сервисы, курсы, Mac, телефон, генераторы кадров) сразу в минус-слова. Отдельно искать целевые запросы, которые не попали ни в одну группу, и добавлять их ключами.
- Правило паузы: группа с 60+ кликами, у которой 0 `trial_download` и 0 `begin_checkout`, на паузу. Ноль кликов по Buy сам по себе слабый сигнал, ноль по обоим сильный.
- Ставки на Manual CPC можно менять сколько нужно: у ручных ставок нет периода обучения. Правило «не больше 20% за раз» относится к автостратегиям.
- Через 1-2 недели: Auction Insights и реальная цена клика по группам. Прогноз Google ($21 за клик) не принимать буквально.
- Решение о масштабе через 30 дней, по данным, а не по первым кликам.
- Текст объявления и заголовок лендинга должны совпадать: «Type a topic, get a finished YouTube video».
- Никаких обещаний дохода в объявлениях: Google отклоняет «заработай» как get-rich-quick.

## Вне Google Ads (решает владелец)

- Тестовая покупка со второго аккаунта до запуска: purchase в GA4 DebugView, потом в Google Ads (лаг до суток), потом возврат.
- Подпись установщика: без неё риск отклонения по политике о нежелательном ПО и предупреждение SmartScreen. Azure Trusted Signing для частных лиц, по имеющимся данным, только США и Канада; вероятный путь из Казахстана: OV или EV сертификат.
- Email при скачивании пробной версии и 3 письма: покупка через 10 дней с прямого захода без gclid рекламе не засчитается.
- Серверная передача покупок: webhook Whop → офлайн-конверсии Google Ads по gclid и GA4 Measurement Protocol с тем же transaction_id.
- Копия кампании в Microsoft Ads (Bing): дешевле клик, аудитория больше на Windows. Нужен отдельный аккаунт.
