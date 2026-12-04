# Как начать продавать The Smartest Cat AI

Пошагово, от готового кода до первой продажи. Всё бесплатно, кроме комиссий Whop с продаж.

## 0. Что уже готово

- Программа: `C:\AgentStudio\app`. Установщик собирается командой из раздела 4.
- Сервер проверки лицензий: `C:\AgentStudio\license-server` (Cloudflare Worker).
- Лицензионное соглашение: `app\build\EULA.txt` (показывается при установке).
- Иконка, мастер первого запуска, проверка ключа OpenRouter, проверка лицензии Whop.
- Автообновление, бесплатная проба на одно видео, русский и английский интерфейс, загрузка на YouTube.

## 1. Whop: магазин и продукт (15 минут)

1. Зарегистрируйтесь на whop.com/sell, назовите магазин.
2. **Products → Add product**: название «The Smartest Cat AI», цена (например, $49 разово или подписка), описание. Текст можно взять из `app\README.md`.
3. Установите приложение **Software** на свой whop (whop.com/apps → Software). Укажите название программы и ссылку на скачивание установщика. Покупатель увидит ключ лицензии и ссылку в своих заказах.
4. **Developer → API keys → Create**: создайте ключ. Сохраните его у себя. **Никуда его не вставляйте, кроме шага 2.4**, и никому не показывайте.
5. В настройках выплат проверьте, какие способы вывода денег доступны в Казахстане.

## 2. Сервер лицензий на Cloudflare (10 минут, бесплатно)

API-ключ Whop нельзя вшивать в программу: с ним можно менять ваши продажи. Поэтому ключ живёт на маленьком сервере.

1. Зарегистрируйтесь на cloudflare.com (бесплатный план).
2. Откройте терминал в папке `C:\AgentStudio\license-server` и выполните:
   ```
   npx wrangler login
   npx wrangler deploy
   ```
3. Wrangler покажет адрес вида `https://smartest-cat-license.<ваше-имя>.workers.dev`. Это адрес сервера.
4. Добавьте ключ Whop как секрет:
   ```
   npx wrangler secret put WHOP_API_KEY
   ```
   и вставьте ключ из шага 1.4, когда он спросит.
5. Рекомендуется: привяжите сервер к вашему продукту, чтобы ключ от другого товара в вашем магазине Whop не открывал программу. В панели Whop откройте продукт и скопируйте его ID (`prod_...`), затем выполните `npx wrangler secret put PRODUCT_ID` и вставьте этот ID.
6. После каждого обновления `worker.js` (последнее 28.11.2026: проверка секрета и продукта, повторное чтение после привязки компьютера) снова выполните `npx wrangler deploy`.

## 3. Настройка программы перед сборкой

Откройте `C:\AgentStudio\app\resources\release.json` и впишите адреса:

```json
{
  "licenseEndpoint": "https://smartest-cat-license.<ваше-имя>.workers.dev",
  "purchaseUrl": "https://whop.com/<ваш-магазин>",
  "updateUrl": "https://<адрес-папки-с-обновлениями>",
  "youtubeClientId": "<ID OAuth-клиента Google>",
  "youtubeClientSecret": "<секрет этого клиента>",
  "youtubeVerified": false
}
```

- Эти настройки зашиваются внутрь программы при сборке (раздел 4). Отдельным файлом рядом с программой они не лежат, поэтому покупатель не может их поменять. После любой правки `release.json` соберите установщик заново.
- Пока `licenseEndpoint` пустой, программа работает без проверки лицензии (сборка для себя и для тестов).
- Пока `updateUrl` пустой, автообновление выключено.
- Пока `youtubeClientId` пустой, кнопка загрузки на YouTube просит покупателя вписать свой Google-клиент (раздел 6).

## 4. Сборка установщика

В терминале в `C:\AgentStudio\app`:

```
npm run release:prepare
npm run build:win
```

Готовый установщик: `C:\AgentStudio\app\dist\SmartestCatAI-Setup-<версия>.exe`. Загрузите его туда, куда ведёт ссылка в приложении Software на Whop.

Без подписи Windows покажет «Неизвестный издатель», и покупателю придётся нажать «Подробнее → Выполнить в любом случае». Это нормально для программ без платного сертификата; напишите об этом одной строкой на странице Whop.

## 5. Автообновление (настроено 01.12.2026)

Программа сама проверяет папку обновлений через 8 секунд после запуска и потом каждые 3 часа, скачивает новую версию в фоне и ставит её при закрытии программы (или сразу, кнопкой «Restart to update»). В Настройках → Licence есть кнопка «Check for updates».

- Папка обновлений: бакет R2 `smartest-cat-releases`, его раздаёт сервер лицензий. Адрес в программе: `https://smartest-cat-license.thesmartestcat.workers.dev/updates`.
- Ссылка на скачивание для покупателей (на лендинге и на странице ключа в покупке Whop): `https://smartest-cat-license.thesmartestcat.workers.dev/download`. Она ведёт на архив самой новой версии (установщик и инструкция). Если архив этой версии не загружен, ссылка отдаёт просто установщик.

Как выпустить обновление:

1. Поднимите версию в `app\package.json` (например, `"version": "1.0.1"`) и соберите: `npm run build:zip`. Это собирает установщик и потом делает архив для покупателей `dist\SmartestCatAI-1.0.1.zip`: внутри установщик и инструкция «How to install (read me first).pdf» (её текст в `app\release\install-guide.html`, на английском).
2. Загрузите четыре файла из `app\dist` в таком порядке (последним `latest.yml`, чтобы программы не увидели версию раньше, чем загрузится установщик):
   ```
   cd C:\AgentStudio\license-server
   npx.cmd wrangler r2 object put smartest-cat-releases/SmartestCatAI-Setup-1.0.1.exe.blockmap --file ..\app\dist\SmartestCatAI-Setup-1.0.1.exe.blockmap --remote
   npx.cmd wrangler r2 object put smartest-cat-releases/SmartestCatAI-Setup-1.0.1.exe --file ..\app\dist\SmartestCatAI-Setup-1.0.1.exe --remote
   npx.cmd wrangler r2 object put smartest-cat-releases/SmartestCatAI-1.0.1.zip --file ..\app\dist\SmartestCatAI-1.0.1.zip --remote
   npx.cmd wrangler r2 object put smartest-cat-releases/latest.yml --file ..\app\dist\latest.yml --content-type text/yaml --remote
   ```
3. Старые установщики можно удалить из бакета через несколько дней.

## 6. Загрузка на YouTube

Покупатель нажимает «Загрузить на YouTube», входит в свой Google-аккаунт в браузере, и видео с названием, описанием, источниками, тегами и обложкой уходит на его канал.

**Свой Google-клиент (один раз, бесплатно):**

1. console.cloud.google.com → создайте проект «The Smartest Cat AI».
2. **APIs & Services → Library**: включите **YouTube Data API v3**.
3. **OAuth consent screen**: тип External, название программы, ваша почта поддержки. Scopes: `youtube.upload` и `youtube.readonly`.
4. **Credentials → Create credentials → OAuth client ID**, тип **Desktop app**. Скопируйте Client ID и Client secret в `release.json` (раздел 3). Для desktop-клиента Google не считает этот секрет тайной, его можно вшивать в программу.

**Два ограничения Google, о которых надо знать до продажи:**

- Пока проект не прошёл проверку YouTube (audit), все видео, загруженные через API, YouTube делает с ограниченным доступом. Покупатель открывает YouTube Studio и одним кликом делает видео открытым. Программа об этом предупреждает. Заявка на проверку: support.google.com/youtube/contact/yt_api_form. После одобрения поставьте `"youtubeVerified": true` и выпустите обновление.
- Дневная квота общая на всех покупателей: по умолчанию 100 загрузок видео в день на весь проект (видео и Shorts считаются отдельно), обложки и остальное идут из отдельных 10 000 единиц. Проверено по developers.google.com/youtube/v3/determine_quota_cost 27.11.2026. Увеличение квоты просят в той же форме. Пока квоту не подняли, покупатель может вписать свой Google-клиент в Настройках → YouTube: у него будет своя квота. Но его собственный проект тоже не проверен, поэтому видео так же придут с ограниченным доступом.

Своя обложка ставится только на канал, подтверждённый по телефону (youtube.com/verify). Если канал не подтверждён, видео загрузится, а программа подскажет поставить обложку в Studio.

## 7. Бесплатная проба

Без лицензии покупатель может сделать одно видео до 3 минут. На нём в углу маленькая надпись «Made with The Smartest Cat AI». После этого программа просит купить лицензию. Проба работает только в сборке с `licenseEndpoint`; в сборке для себя ограничений нет.

## 8. Remotion

Вы частное лицо, поэтому Remotion для вас бесплатен, даже если вы продаёте программу. Покупатели рендерят видео у себя на компьютере, и про этот случай лучше получить письменное подтверждение. Шаблон письма на hi@remotion.dev:

> Hi! I'm an individual developer (1 person). I'm building a Windows desktop app that renders videos locally on the buyer's computer using my own Remotion templates (buyers cannot edit or upload Remotion code). Can my customers use it under my Free License, or do I need Remotion for Automators? Thank you!

## 9. Перед первой продажей

- Сделайте 2-3 видео сами на своём ключе OpenRouter и посмотрите их целиком.
- Раздайте программу 5-10 знакомым бесплатно (бета) и соберите замечания.
- Проверьте установщик на другом компьютере с Windows 10 или 11.
