# The Smartest Cat AI: как продолжить на другом компьютере

Последнее обновление: 01.12.2026. Версия программы: 1.0.2.

## Что где живёт

| Что | Где | Зависит от этого компьютера? |
|---|---|---|
| Код программы, сервера, котов, документы | этот репозиторий (GitHub, закрытый) | нет |
| Сервер лицензий и раздача установщиков | Cloudflare, worker `smartest-cat-license` + бакет R2 `smartest-cat-releases` | нет |
| Продажи, покупатели, приложение «Your licence key» | Whop, бизнес smartcatalgo auto flow | нет |
| Секрет подписи ключей `KEY_SECRET` | на сервере (прочитать нельзя) + у Бекета в менеджере паролей | **копия должна быть у Бекета** |
| Ключ API Whop | на сервере (`WHOP_API_KEY`); новый можно создать в Whop → Developer → API keys | нет |

Если пропадёт `KEY_SECRET` и сервер придётся пересоздать, все выданные ключи `CAT-...` перестанут работать.

## Поставить всё на новом компьютере

1. Установить: Git, Node.js 24 (LTS), Python 3.12 (только для перерисовки котов), Claude Code.
2. Скачать код:
   ```
   git clone https://github.com/beketalimusin-create/cat77777777.git C:\AgentStudio
   cd C:\AgentStudio\app
   npm install
   ```
3. Собрать бандл видео (его нет в репозитории): `npm run video:bundle`.
4. Встроенный браузер Remotion (`app/resources/chrome-headless-shell`, 283 МБ) тоже не хранится в репозитории: `npm run release:prepare` скачивает и кладёт его на место (см. `app/scripts/prepare-release.mjs`).
5. Проверка: `npm run typecheck`, `npm test`, `node --test ../license-server/lib.test.mjs`.
6. Войти в Cloudflare для выкладки сервера и обновлений: `cd C:\AgentStudio\license-server`, затем `npx.cmd wrangler login`.
7. Заметки Claude о проекте лежат в `claude-memory/`. Чтобы Claude на новом компьютере их видел, скопировать их в его папку памяти (`%USERPROFILE%\.claude\projects\<проект>\memory\`) или просто сказать ему прочитать `claude-memory/MEMORY.md` и этот файл.

## Как выпустить обновление

Полностью: `SELLING.md`, раздел 5. Коротко:
1. Поднять `version` в `app/package.json`.
2. `cd app` → `npm run typecheck && npm test` → `npm run build:win`.
3. Загрузить в R2 (последним `latest.yml`):
   ```
   cd ..\license-server
   npx.cmd wrangler r2 object put smartest-cat-releases/SmartestCatAI-Setup-X.Y.Z.exe.blockmap --file ..\app\dist\SmartestCatAI-Setup-X.Y.Z.exe.blockmap --remote
   npx.cmd wrangler r2 object put smartest-cat-releases/SmartestCatAI-Setup-X.Y.Z.exe --file ..\app\dist\SmartestCatAI-Setup-X.Y.Z.exe --remote
   npx.cmd wrangler r2 object put smartest-cat-releases/latest.yml --file ..\app\dist\latest.yml --content-type text/yaml --remote
   ```
4. `git add -A && git commit -m "..." && git push`.

Программы покупателей сами проверяют обновления (при запуске и каждые 3 часа) и ставят их при закрытии.

## Адреса

- Сервер лицензий: `https://smartest-cat-license.thesmartestcat.workers.dev` (`/validate`, `/download`, `/updates/<файл>`, `/whop/experiences/<exp>`).
- Ссылка на скачивание для покупателей: `https://smartest-cat-license.thesmartestcat.workers.dev/download`.
- Магазин: `https://whop.com/smartcatalgo-com/the-smartest-cat` (продукт `prod_F9KBCxjo5oYm4`, план `plan_XnOCU4gI61tGH`).
- Приложение Whop «Your licence key»: `app_O0jVfizuIWsPBy`, раздел `exp_kkpqfDn5UR5rA8`. Ключу API Whop нужны права на просмотр и изменение участников (Manage members).
- Настройки сборки (сервер, магазин, обновления, Google) зашиваются в программу из `app/resources/release.json` при сборке.

## Документы

- `SELLING.md`: шаги продаж и выпуска.
- `PROGRESS.md`: журнал работы.
- `app/docs/superpowers/specs/`: дизайн-документы (стили оформления ждут выполнения по плану `app/docs/superpowers/plans/2026-12-01-video-looks.md`).
- `scratch/catrig/`: код рисования котов (`head_v3.py`, `eyes_v2.py`, `paint_cats.py`, `pack_cats.py`).
