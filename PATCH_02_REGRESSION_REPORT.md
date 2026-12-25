# PATCH_02_REGRESSION_REPORT.md — CPSPU Creative Studio v0.1

**Дата проверки:** 2026-12-25  
**Объект:** состояние проекта после `Stabilization Patch 01` (без изменения архитектуры, интерфейса, данных и исходного кода).  
**Среда:** Node `v22.24.0`, Bun `1.4.5`, npm `10.9.9`, Vite `v8.4.6`, headless Chromium (`playwright-cli`).  
**Публикация / GitHub:** не выполнялись.

---

## 1. Воспроизводимость и сборка

| Команда | Результат | Фактический вывод / длительность |
|---------|-----------|------------------------------------|
| `bun install --frozen-lockfile` | **PASS** | `Checked 175 installs across 289 packages (no changes) [10.00ms]`. Lock-файл `bun.lock` (67 КБ) валиден, `package-lock.json` отсутствует. |
| `npm test` (`tsx --test src/core/core.test.ts`) | **PASS** | `tests 11, pass 11, fail 0, cancelled 0, skipped 0, duration_ms 408.895767`. |
| `npm run lint` (`tsc --noEmit`) | **PASS** | Ошибок TypeScript нет (код выхода `0`). |
| `npm run build` (`vite build`) | **PASS** *(с 2 предупреждениями)* | `✓ built in 475ms`: `dist/index.html` (`1.56 kB`), `dist/assets/index-CTQ5NmUb.css` (`23.62 kB`), `dist/assets/index-BR3ScanG.js` (`630.84 kB`). Предупреждения: (1) `__dirname` в `vite.config.ts:22:40` (планируемое изменение `configLoader: 'native'`); (2) размер JS-чанка `>500 kB`. |

---

## 2. Таблица регрессионных проверок

| № | Проверка | Результат | Фактические наблюдения | Обнаруженные проблемы | Необходимые исправления |
|---|----------|-----------|------------------------|-----------------------|-------------------------|
| 1 | Создание и загрузка проектов | **PASS** | В браузере (`playwright-cli`, `1440×900`) создаётся новый проект «Регрессия Patch 02», число проектов вырастает с 5 до 6, после `page.reload()` проект сохраняется. Все 6 `WorkType` (`song_new`, `poem_to_song`, `music_for_lyrics`, `partial_revision`, `instrumental`, `multimedia`) строят валидный DAG. | Не обнаружено. | Не требуется. |
| 2 | Сохранение и восстановление через `LocalStorageRepository` | **PASS** *(с замечанием по `App.tsx`, см. №14)* | Unit-тесты и доп. прогон: сохранение/чтение работает; при повреждённом JSON возвращает `[]` и заполняет `getLastError()`; при не-массиве возвращает `[]`; при смешанном массиве `[valid0, {broken}, valid1, null, valid2]` сохраняет все 3 валидных проекта и фиксирует предупреждение по 2 битым; при `SecurityError` и `QuotaExceededError` не падает. | Поведение **самого** `LocalStorageRepository` корректно. Интеграционная проблема в `App.tsx` вынесена отдельно в п. 14. | См. п. 14. |
| 3 | Импорт и экспорт JSON | **PASS** | Round-trip `buildExportBundle → exportProjectJson → validateAndParseImportJson` проходит для всех 5 проектов (`valid=true`). | Не обнаружено. | Не требуется. |
| 4 | Экспорт Markdown и Prompt Pack | **PASS** | Для всех 5 seed-проектов генерируются `Markdown` и `Prompt Pack`, содержат название проекта и честное уведомление «аудиофайл ещё не сгенерирован». Модальное окно «Экспорт» в браузере открывается и отображает честный статус аудио/Suno. | Не обнаружено. | Не требуется. |
| 5 | Сохранность всех 5 предзагруженных проектов | **PASS** | Подтверждены в коде и в браузере: `proj_cpspu_001` «Свет в иллюминаторе», `proj_cpspu_002` «Млечный путь», `proj_flowers_uk` «Де квіти співають», `proj_biostation` «Бабусина біостанція», `proj_stars_family` «Через звёзды — к тебе». | Не обнаружено. | Не требуется. |
| 6 | Создание новой версии артефакта (`v1 → v2 → v3`) | **PASS** | Проверено unit-тестом и доп. сценарием `v1 → v2 → v3`: `version` инкрементируется, `parent_version` сохраняется, история не удаляется. | Не обнаружено. | Не требуется. |
| 7 | Статусы `draft` / `keep` / `approved` / `superseded` | **PASS** | Цепочка проверена: `v1:superseded, v2:approved`; создание `v3:draft` не понижает `v2:approved` (`v1:superseded, v2:approved, v3:draft`); утверждение `v3` переводит `v2` в `keep` (`v1:superseded, v2:keep, v3:approved`). | Не обнаружено. | Не требуется. |
| 8 | Работа DAG | **PASS** | `buildDefaultTaskPlan` валиден для всех 6 `WorkType`. Цикл (`a ↔ b`) отклоняется. Несуществующая зависимость (`depends_on: ["task_missing"]`) отклоняется. В сценарии E (`instrumental`) текстовые и вокальные задачи получают `not_applicable`. | Не обнаружено. | Не требуется. |
| 9 | `ChangeImpact` | **PASS** | Правка `verse_2` в `art_light_lyrics` помечает `needs_recheck` **только** на `lnk_light_v2_music`; 3 не затронутые связи (`lnk_light_v1_music`, `lnk_light_chorus_music` и др.) остаются `verified`. | Не обнаружено. | Не требуется. |
| 10 | `CoherenceAnchor` и `CoherenceLink` | **PASS** | Суперсидинг якоря создаёт `version: 2` (`active`, `supersedes_anchor_id`), старый переходит в `superseded` без удаления. | В `validateProjectBundle` (см. п. 15) ссылки `CoherenceLink` с несуществующими `source_artifact_id`/`target_artifact_id` не проверяются на целостность. | Необязательно; см. п. 15. |
| 11 | `intentional_tension` с обоснованием | **PASS** | `validateCoherenceFinding` отклоняет пустой/пробельный `tension_rationale`, `recordCoherenceFinding` выбрасывает исключение без обоснования и записывает `resolution_status: "accepted"` с обоснованием. `validateProjectBundle` также отклоняет такую находку без обоснования. | Не обнаружено. | Не требуется. |
| 12 | Совместимость с JSON из первоначального архива (`public/CPSPU-Creative-Studio-v0.1-audit.zip`) | **PASS** | Из архива во временный каталог `/tmp/cpspu_orig_audit` извлечены исходные `src/core/fixtures.ts` и `src/core/export.ts`. Все **5/5** экспортированных ими JSON и все **5/5** «сырых» бандлов (имитация старого `localStorage`) приняты текущей `validateAndParseImportJson` / `validateProjectBundle` (`valid=true`). Временный каталог удалён. | Не обнаружено. | Не требуется. |
| 13 | Отклонение повреждённых данных в `validateProjectBundle` | **PASS** | Проверено и отклонено (`valid=false`): пустой `exported_at`, отсутствующий `format_version`, неверный `format_version` (`9.9.9`), неверный `passport.schema_version` (`9.9`), пустой `passport.title`, отсутствующий `passport.constraints`, `null` в `artifacts`/`tasks`/`anchors`/`links`/`findings`/`events`, `version: 0`, дубликат `artifact_id@vN`, битый `depends_on`, `intentional_tension` без `tension_rationale`. | Не обнаружено. | Не требуется. |
| 14 | Поведение приложения при **полностью** повреждённом `localStorage` | **FAIL (замечание UX / сохранности)** | Воспроизведено в браузере: при записи `"{broken"` в `cpspu_studio_projects_v01` и перезагрузке `LocalStorageRepository.loadAll()` пишет warning `[CPSPU storage] Повреждённый JSON...` и возвращает `[]` (ошибок JS нет), **но `App.tsx` (строки 77–80) видит `saved.length === 0` и сразу вызывает `repository.saveAll(seeds)`**, перезаписывая повреждённый JSON пятью seed-проектами без уведомления пользователя (`toastVisibleOnCorrupt: 0`). | Полная порча JSON в `localStorage` затирается seed-данными без резервной копии и без тоста пользователю. Частично повреждённый массив (`[valid, {broken}]`) при этом сохраняет валидные проекты, но также не показывает пользователю предупреждение. | **Минимальное исправление (предложение, не применялось):** в `App.tsx` перед `repository.saveAll(seeds)` проверять `repository.getLastError()`. Если ошибка чтения/разбора была — сохранить исходную строку в резервный ключ (напр. `cpspu_studio_projects_v01_backup`) или не перезаписывать её автоматически и показать `showToast(...)` с предупреждением. |
| 15 | Проверка ссылочной целостности `CoherenceLink` при импорте | **PASS** *(с замечанием)* | Тест `EDGE dangling link artifact_id`: `validateProjectBundle` вернул `true` для ссылки с несуществующими `source_artifact_id: "missing_src"` и `target_artifact_id: "missing_dst"`. | Битые ссылки в импортируемом файле проходят валидацию. | **Минимальное исправление (опционально):** добавить предупреждение/проверку в `validateProjectBundle` (по согласованию, чтобы не отклонять старые частичные экспорты, если такое поведение допустимо). |
| 16 | Проверка 6 рабочих областей в браузере | **PASS** | Открыты `Creative Brief`, `Creative Workflow`, `Literary Studio`, `Music Studio`, `Coherence Layer`, `Registry & Review`; `consoleErrors: []`. | Не обнаружено. | Не требуется. |
| 17 | Сервер: ограничение размера запроса (`512kb`) | **PASS** | `POST /api/ai/generate-lyrics` с телом `~520 КБ` → `HTTP 413` `{"error":"Превышен допустимый размер запроса (максимум 512kb)."}`. | Не обнаружено. | Не требуется. |
| 18 | Сервер: обработка ошибочного JSON и валидация типов/длин | **PASS** | Битый JSON `{broken` → `400`; массив `[]` → `400`; `title: 123` → `400`; `title` длиной `201` → `400`; `exclusions: [1, 2]` → `400`; неизвестный `GET /api/does-not-exist` → `404` JSON. Заголовки: `X-Content-Type-Options: nosniff`, `X-Powered-By` отключён. | Не обнаружено. | Не требуется. |
| 19 | Сервер: ограничение частоты запросов (`rate limit`) | **PASS** | Отправлена серия POST-запросов с пустым `{}` (отсекаются валидацией до вызова Gemini, квота не расходуется). На 21-м запросе, прошедшем `express.json`, возвращён `HTTP 429` с `Retry-After: 60` и JSON-сообщением. После теста сервер перезапущен (`restart_dev_server`) для сброса счётчика. | Не обнаружено. | Не требуется. |
| 20 | Сервер: таймаут Gemini и обработка битого ответа модели | **PASS** *(модульный прогон)* | На экземпляре `GeminiAdapter` с `AI_REQUEST_TIMEOUT_MS=5000` и зависшим mock `interactions.create`: выброшен `TimeoutError` за `5002 ms` (`Превышено время ожидания ответа AI-сервиса (5 с).`). При mock-ответе `"{not-json"`: выброшена чистая ошибка `Модель вернула некорректный JSON-ответ.`. | Не обнаружено. | Не требуется. |
| 21 | Сервер: отсутствие `GEMINI_API_KEY` и обработка ошибок | **PASS** | С `env -u GEMINI_API_KEY`: `isAvailable() === false`, `generateLyricsDraft` отклоняется понятным сообщением про `Settings > Secrets` (без утечки значений). `GET /api/ai/status` возвращает `200`, `POST /api/audio/generate` возвращает `501` (`unavailable`). | Не обнаружено. | Не требуется. |
| 22 | Отсутствие секретов в клиентском bundle | **PASS** | `grep -rnE 'GEMINI_API_KEY|AIza[0-9A-Za-z_-]{10,}|@google/genai|process\.env' dist/assets/ dist/index.html` → совпадений нет (`CLIENT_BUNDLE_CLEAN`). | Не обнаружено. | Не требуется. |
| 23 | Живой запрос к Gemini (`/api/ai/review-poetic`) | **PASS** | Выполнен один короткий безопасный запрос (2 строки текста, `store: false`, ключ не выводился): `HTTP 200`, `14974 ms`, `provider: "gemini"`, `model: "gemini-helium"`, получены все 5 полей схемы (`formal_level_notes`, `speech_level_notes`, `artistic_level_notes`, `poetic_to_music_fit_notes`, `reviewer_summary`). | Не обнаружено. | Не требуется. |
| 24 | Живые запросы `/api/ai/generate-lyrics` и `/api/ai/review-coherence` | **NOT RUN** | Не выполнялись для экономии внешней квоты API; маршруты проверены на валидацию, лимиты, обработку ошибок и таймауты. | — | При необходимости выполнить отдельной ручной проверкой. |

---

## 3. Сводка проблем и минимальных предлагаемых исправлений

Код приложения в рамках Patch 02 **не изменялся**. Выявленные пункты для решения владельца:

1. **Средний приоритет (сохранность данных при полной порче `localStorage`):** `src/App.tsx` (строки 75–81) перезаписывает полностью нечитаемый JSON в `cpspu_studio_projects_v01` пятью seed-проектами и не показывает пользователю предупреждение `repository.getLastError()`.  
   *Минимальный фикс:* в `App.tsx` при наличии `repository.getLastError()` не перезатирать повреждённые данные в основном ключе (или предварительно скопировать их в `*_backup`) и показать toast-предупреждение. То же — если при загрузке были пропущены отдельные битые записи из массива.
2. **Низкий приоритет (целостность импортируемых ссылок):** `src/core/export.ts` (`validateProjectBundle`) допускает `CoherenceLink` с несуществующими `artifact_id`.  
   *Минимальный фикс:* при желании проверять вхождение `source_artifact_id` / `target_artifact_id` в множество `artifacts` (либо показывать предупреждение без жёсткого отказа).
3. **Низкий приоритет (сборка Vite):** предупреждения о `__dirname` в `vite.config.ts:22:40` и размере чанка `630.84 kB`. Не блокируют работу `v0.1`; можно оставить на следующий этап.

Ожидаю согласования владельца проекта перед любыми правками или пересборкой архива.
