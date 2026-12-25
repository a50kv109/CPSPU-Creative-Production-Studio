# FINAL_V01_RC_SUMMARY_RU.md — CPSPU Creative Studio v0.1 (Обновлено после Phase 6)

Проведены подготовка Release Candidate (**Phase 5**) и полная runtime-проверка (**Phase 6**) без изменения исходного кода, архитектуры, UI, моделей данных, зависимостей или предзагруженных проектов. Публикация, деплой, операции с GitHub и создание ZIP-архивов **не выполнялись**.

---

## 1. Результаты runtime-проверки (Phase 6)

### Успешно подтверждено вживую (`NODE_ENV=production`)
- **Production-сервер (`NODE_ENV=production`):** запускается без сбоев; отдаёт `GET /` (`200 OK`), JS/CSS-бандлы (`200 OK`), SPA-fallback `GET /nonexistent-view` (`200 OK`), `GET /api/ai/status` (`200 OK`, `available: true`, `model: gemini-helium`, `audio.status: unavailable`), `GET /api/does-not-exist` (`404 JSON`).
- **Все 13 браузерных smoke-сценариев (`playwright-cli`, `1440×900`):** **PASS**
  - Запуск без фатальных ошибок, видны все 6 разделов студии, открываются все 5 seed-проектов.
  - Создание проекта, редактирование, автосохранение и сохранность после `reload`.
  - Реальное скачивание **JSON** (`4,657` B), **Markdown** (`1,243` B) и **Prompt Pack** (`522` B, с честным уведомлением об отсутствии интеграции с Suno).
  - Реальный импорт JSON через `<input type="file">` и сохранность после `reload`.
  - Повреждённый `localStorage`: исходное значение сохранено без перезаписи, создана точная копия в `cpspu_studio_projects_v01_backup`, показаны баннер `role="alert"` и красный тост, попытка создать проект не перезаписала исходный ключ.
  - Аудиогенерация явно помечена как `unavailable`; кнопка «Проверить статус» вызвала `POST /api/audio/generate` (`HTTP 501`) и отобразила честный статус.
- **Безопасность и обработка ошибок API:** malformed JSON (`400`), отсутствующее обязательное поле (`400`), запрос `>512kb` (`413`), rate-limit (21-й POST → `429 Retry-After: 60`), `POST /api/audio/generate` (`501`), `dist/` без секретов и SDK (`CLIENT_BUNDLE_CLEAN`), утечек `GEMINI_API_KEY` в ответах AI нет (`KEY_LEAK_IN_BODY=false`).

### Не пройдено в Phase 6 (важная находка!)
- **Живые запросы к Gemini AI завершились по таймауту (`HTTP 504`):**
  - `POST /api/ai/generate-lyrics` → `504` за `45.027s`
  - `POST /api/ai/review-coherence` → `504` за `45.006s`
  - Диагностический `POST /api/ai/review-poetic` (`AI_REQUEST_TIMEOUT_MS=25000`) → `504` за `25.031s` *(в Patch 02 возвращал `200` за `14.974s`)*
  - Сервер обработал таймауты корректно (без падений и утечек), но **живые AI-маршруты в момент проверки Phase 6 не вернули готовый ответ**. Это зафиксировано как `RI-01` (**High**) в `docs/FINAL_V01/15_RUNTIME_ISSUE_REGISTER.md`.

---

## 2. Оставшиеся ограничения и блокеры

- **Условный блокер для AI-сценариев (`RI-01`):** нужно выяснить причину таймаутов `gemini-helium` / upstream-соединения и повторно проверить живые ответы на всех трёх `/api/ai/*` маршрутах, прежде чем заявлять об их стабильной доступности. Ручные сценарии (редактор, версии, CCL, просодия, экспорт/импорт) работают полностью.
- **Техдолг и мелкие находки (`RI-02`–`RI-06`):** таймаут через `Promise.race` без `AbortSignal`; `npm run start` может не передавать `SIGTERM` дочернему процессу `tsx`; `X-Content-Type-Options: nosniff` выставляется только на `/api/*`; кнопка «Проверить статус» логирует ожидаемый `501` как `[ERROR]` в консоли браузера; нет UI восстановления из бэкапа; шаблонные `name`/`version` в `package.json`; предупреждения `vite build`.
- **Не проверялось в Phase 6:** работа сервера с отсутствующим `GEMINI_API_KEY` (`HTTP 503`), внешний архив владельца с `bun.lock` и независимый прогон на стороне владельца.

---

### Новые файлы отчётов Phase 6 и Phase 6.1

- `docs/FINAL_V01/14_RUNTIME_VERIFICATION_REPORT.md`
- `docs/FINAL_V01/15_RUNTIME_ISSUE_REGISTER.md`
- `docs/FINAL_V01/16_AI_TIMEOUT_INVESTIGATION.md` *(Phase 6.1: диагностика таймаутов Gemini AI)*
- `docs/FINAL_V01/17_API_COMPATIBILITY_AUDIT.md` *(Phase 6.2: аудит совместимости API, модели и авторизации)*

### Диагностический вывод Phase 6.1 (без изменения кода)
- **Сеть/TLS к Google API в порядке (`CONFIRMED`):** неавторизованный запрос к `https://generativelanguage.googleapis.com/v1beta/interactions` вернул `HTTP 403` за **`58 ms`** (`DNS=0.048 ms`, `TCP=0.43 ms`, `TLS=42 ms`).
- **Дело не в промпте, JSON Schema или скрытых ретраях SDK (`CONFIRMED`):** один минимальный запрос `gemini-helium` (`"Ответь одним словом: ok"`, без `system_instruction` и `response_format`, `automatic_continuation: false`, `retries: { strategy: 'none' }`, `timeout_ms: 20000`) ушёл **ровно 1 сетевым запросом** и не получил HTTP-заголовков (`status=none`) за `19,998 ms`, после чего корректно прервался по `APIConnectionTimeoutError`.
- **SDK `@google/genai` `2.32.0` поддерживает реальную отмену (`CONFIRMED`):** опция `timeout_ms` прервала `fetch` на `19,998 ms`; текущая обёртка `Promise.race` в `geminiProvider.ts` этого не использует.
- **Вероятная причина (`PROBABLE`):** проблема на стороне upstream Gemini API / доступности или задержки модели `gemini-helium` на `/v1beta/interactions` (точная внутренняя причина на стороне сервера Google из клиентских логов не видна — `NOT VERIFIED`).

### Вывод аудита совместимости Phase 6.2 (без изменения кода)
- **Текущая API-поверхность (`CONFIRMED`):** `@google/genai@2.32.0` с `GEMINI_API_KEY` (без `vertexai`/`project`/`location`) обращается к **Gemini Developer API** — `https://generativelanguage.googleapis.com/v1beta/interactions`.
- **Официальная совместимость `gemini-helium` (`CONFIRMED`):** модель официально поддерживается на **обеих** поверхностях — и на **Gemini Developer API** (`generativelanguage.googleapis.com/v1beta/interactions`, по ключу `GEMINI_API_KEY`), и на **Gemini Enterprise Agent Platform / Vertex AI** (`aiplatform.googleapis.com/v1/projects/{project}/locations/global/interactions`, через Google Cloud IAM/ADC). Она не привязана исключительно к `aiplatform.googleapis.com`, но эти поверхности не взаимозаменяемы по авторизации.
- **Важный скрытый фактор (`CONFIRMED`):** у `gemini-helium` по умолчанию `thinking_level: high`, а `server/ai/geminiProvider.ts` не передаёт `generation_config.thinking_level` — это усиливает задержку до получения HTTP-заголовков. Кроме того, `isAvailable()` проверяет лишь наличие непустого ключа, а не права доступа к модели.
- **Разделение ошибок:** неавторизованный `403` (`DIAG-02`) доказывает только доступность сети; пользовательский `403 PERMISSION_DENIED` — это отказ в доступе/правах проекта/ключа (не таймаут и не `Promise.race`); таймауты `status=none` в Phase 6/6.1 — отдельное отсутствие HTTP-ответа (возможно, из-за `thinking_level: high` и/или задержки upstream).
- **Рекомендуемый вариант (не реализован):** **Вариант A** — остаться на простом серверном **Gemini Developer API (`GEMINI_API_KEY`)** с настраиваемой моделью (`gemini-3.5-flash-lite` как быстрая замена устаревшей `gemini-2.5-flash`, либо `gemini-helium` с явным `thinking_level: 'low'`/`'minimal'`), нативным `timeout_ms` + `retries: { strategy: 'none' }` + `automatic_continuation: false` и обработкой `APIConnectionTimeoutError` → `504`. Перед патчем владельцу рекомендуется проверить права проекта/ключа для `403` без включения платного биллинга.

### Patch 04A — Постпубликационная стабилизация репозитория (без отправки на GitHub)
- **Сравнение с живым GitHub (`main`, коммит `faff057ea272`):** единственное расхождение между опубликованным репозиторием (`75` файлов) и рабочей копией (`76` файлов) — отсутствие **`bun.lock`** (`67,709` байт) на GitHub. Файлы `package.json`, `README.md` и `.gitignore` совпадали побайтно.
- **Исправлено / создано:** `package.json` (`cpspu-creative-production-studio` / `0.1.0`), `README.md` (актуализированы метаданные, ссылки на лицензию/CI/Patch 04A), `docs/LICENSING_STATUS.md` (лицензия намеренно не выбрана), `.github/workflows/ci.yml` *(подготовлен, на GitHub Actions ещё не запускался)*, `docs/POST_PUBLICATION/PATCH_04A_REPORT.md`.
- **Проверено:** `bun install --frozen-lockfile` (`bun v1.4.5`, `11.00ms`, без изменений), `npm test` (`13/13`, `373.24ms`), `npm run lint` (PASS), `npm run build` (`478ms`, 2 неблокирующих предупреждения), `CLIENT_BUNDLE_CLEAN`. Переменная `APP_URL` в `.env.example` не используется в коде (резервная шаблонная).
- **Важно для владельца:** при синхронизации на GitHub проверьте, что **`bun.lock`** действительно появился в корне `main` (при необходимости загрузите файл вручную через GitHub UI/Git CLI). Выводы Phase 6–6.2 (`403/504`, `AudioAdapter: unavailable`) сохранены без изменений.

### Patch 04B — Восстановление `bun.lock` и проверка GitHub Actions
- **Исходное состояние GitHub (`main`, коммит `b7b182da4e2e`):** `78` файлов на GitHub против `79` локально — отсутствует только **`bun.lock`**. `package.json` (`cpspu-creative-production-studio` / `0.1.0`), `.gitignore` и `.github/workflows/ci.yml` совпадают побайтно. `.gitignore` не блокирует `bun.lock`.
- **Локальный `bun.lock` (восстановлен из корня проекта, не перегенерирован):** `67,709` байт, `lockfileVersion: 2`, `configVersion: 1`, `289` пакетов, SHA-256 `6a04cc9597df…`, точное совпадение `9/9` `dependencies` и `9/9` `devDependencies` с `package.json`, секретов нет.
- **Локальные проверки (`bun 1.4.5`, Node `v22.24.0`):** `bun install --frozen-lockfile` (`EXIT=0`, `12.00ms`, SHA-256 без изменений), `npm test` (`13/13`, `398.05ms`), `npm run lint` (`EXIT=0`), `npm run build` (`471ms`, 2 прежних предупреждения).
- **GitHub Actions (реальный запуск `#1`, `51832633945` на `b7b182da4e2e`):** `completed` / **`success`** (`26s`, все шаги `success`, включая `Install dependencies (frozen lockfile)`). **Важная находка:** в Bun `1.4.5` вызов `bun install --frozen-lockfile` при полном отсутствии `bun.lock` всё равно возвращает код `0` (проверено в чистой временной директории), поэтому этот зелёный запуск ещё не подтверждает воспроизводимую установку по lock-файлу.
- **Синхронизация с GitHub (блокер):** в среде AI Studio нет `.git` и учётных данных GitHub (`GITHUB_TOKEN`/`GH_TOKEN`/`.git-credentials`/`.netrc`), а встроенный экспортёр дважды пропустил `bun.lock`. Отправка не выполнена; требуется ручная загрузка `/bun.lock` в корень `main` и проверка нового запуска CI.
- **Вердикт Patch 04B:** **`PATCH 04B BLOCKED`** (подробности: `docs/POST_PUBLICATION/PATCH_04B_REPORT.md`).

---

## 4. Итоговый вердикт

**`READY WITH KNOWN LIMITATIONS`**

Локальное ядро, production-раздача, защита данных, импорт/экспорт, безопасность API и все 13 браузерных сценариев подтверждены в реальном runtime (**PASS**). Однако из-за таймаутов живых вызовов Gemini (`RI-01`) перед публичным релизом AI-функций требуется повторная проверка upstream-доступа к модели.

### Рекомендуемый следующий шаг (ожидает решения владельца)
1. Повторно проверить доступность/задержку `gemini-helium` (и при необходимости согласовать `AbortSignal` в `GeminiAdapter`).
2. При желании — одобрить небольшой патч для `RI-03`/`RI-04`/`RI-05` и метаданных `package.json`.
3. Или зафиксировать текущую v0.1 как локальный RC с задокументированным `RI-01` и перейти к контролируемой публикации в GitHub (проверив включение `bun.lock`).

Дальнейшие действия остановлены до явного одобрения владельца.
