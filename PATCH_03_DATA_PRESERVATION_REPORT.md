# PATCH_03_DATA_PRESERVATION_REPORT.md — CPSPU Creative Studio v0.1

**Статус:** Patch 03 реализован и проверен (публикация, GitHub и сборка релизного архива не выполнялись).  
**Дата:** 2026-12-25  
**Среда:** Node `v22.24.0`, Bun `1.4.5`, npm `10.9.9`, Vite `v8.4.6`, headless Chromium (`playwright-cli`).

---

## 1. Изменённые файлы

- `src/core/storage.ts` — добавлены `PROJECTS_BACKUP_KEY` (`cpspu_studio_projects_v01_backup`), типы `StorageLoadStatus` / `StorageLoadResult`, метод `loadWithStatus()` с различением `empty` / `ok` / `partial_corrupt` / `corrupt`, резервное копирование исходного содержимого с проверкой чтения, сохранение исходной ошибки при повторном вызове `loadAll()` / `loadWithStatus()`, блокировка автозаписи (`autoSaveBlocked`) при `corrupt`, `partial_corrupt` или ошибке резервной копии, возврат `boolean` из `saveAll()`.
- `src/core/export.ts` — в `ImportValidationResult` добавлено поле `warnings?: string[]`; в `validateProjectBundle()` добавлена неблокирующая проверка существования `source_artifact_id` и `target_artifact_id` каждой `CoherenceLink` среди идентификаторов `artifacts` (ссылки не удаляются и проект не отклоняется).
- `src/App.tsx` — однократная инициализация через `repository.loadWithStatus()` (убран повторный вызов `loadAll()`), запрет записи seed-проектов поверх повреждённых данных (при `corrupt` открываются только в памяти), пропуск автозаписи на первичном монтировании, честные toast-уведомления при блокировке/ошибке записи и предупреждениях по ссылкам при импорте, компактный баннер предупреждения (`role="alert"`) в верхней части `<main>` с кнопкой «Скрыть».
- `src/core/core.test.ts` — сохранены все 11 предыдущих тестов (в тесте 11 для независимых состояний хранилища используются отдельные экземпляры `LocalStorageRepository`, поскольку повторный вызов на том же экземпляре теперь намеренно сохраняет исходную ошибку) и добавлены 2 новых комплексных теста Patch 03 (итого **13/13**).

**Не изменялись:** архитектура CPSPU Core и CCL, модель `ProjectBundle`, 5 seed-проектов, навигация и общий дизайн студии, `server.ts`, `server/ai/geminiProvider.ts`, `package.json`, `bun.lock`.

---

## 2. Результаты обязательных регрессионных тестов (11 сценариев)

| № | Сценарий | Результат | Что проверялось | Фактический результат |
|---|----------|-----------|-----------------|-----------------------|
| 1 | Первый запуск (отсутствует ключ `localStorage`) | **PASS** | Unit-тест (`loadWithStatus`) и браузер (`localStorage.clear()` → `reload`). | Статус `empty`, `autoSaveBlocked=false`, созданы и сохранены **5** seed-проектов, баннер предупреждения отсутствует (`alertCount=0`). |
| 2 | Корректное хранилище | **PASS** | Unit-тест и повторный `reload` в браузере; создание пользовательского проекта «Пользовательский проект P03» и `reload`. | Статус `ok`, все 5 seed-проектов и пользовательский проект загружаются без изменений, `alertCount=0`. |
| 3 | Полностью повреждённый JSON | **PASS** | Unit-тест и браузер (`"{broken-by-test"` в `cpspu_studio_projects_v01` → `reload` → попытка создать проект). | Статус `corrupt`, исходное значение `cpspu_studio_projects_v01` сохранено без изменений (`mainPreserved=true`), копия в `cpspu_studio_projects_v01_backup` идентична (`backupMatches=true`), `saveAll()` вернул `false`. |
| 4 | Вместо массива хранится другой тип данных | **PASS** | Unit-тест (`{"unexpected":"object"}`) и браузер (`{"wrong":true}`). | Статус `corrupt`, исходное значение сохранено (`mainPreserved=true`), резервная копия создана и идентична (`backupMatches=true`), предупреждение показано (`alertVisible=true`), автозапись заблокирована. |
| 5 | Частично повреждённый массив | **PASS** | Unit-тест (`[seed0, {bad:true}, seed1]`) и браузер (`reload`). | Статус `partial_corrupt`, загружены **2** корректных проекта, `skippedCount=1`, исходный массив целиком сохранён в `cpspu_studio_projects_v01_backup` и **не перезаписан** в `cpspu_studio_projects_v01`, баннер содержит `1 пропущено`. |
| 6 | Ошибка записи резервной копии | **PASS** | Unit-тест (`setItem` на `cpspu_studio_projects_v01_backup` бросает `QuotaExceededError`). | `backupCreated=false`, `backupError` содержит `QuotaExceededError`, `autoSaveBlocked=true`, `saveAll(seeds)` возвращает `false`, исходный ключ не тронут. |
| 7 | Повторная инициализация не уничтожает исходную ошибку | **PASS** | Unit-тест (повторный вызов `loadAll()` и `loadWithStatus()` после `corrupt`) и код `App.tsx` (однократный `useRef`). | Значение `getLastError()` полностью совпадает до и после повторных вызовов; `App.tsx` вызывает `loadWithStatus()` один раз. |
| 8 | Понятное предупреждение пользователю и честный статус записи | **PASS** | Браузер (`playwright-cli` + визуальная проверка скриншота `.playwright-cli/patch03-banner-top.png` при `1440×900`). | Видим жёлтый баннер `role="alert"` (`headerBottom: 56`, `alertTop: 92`, без перекрытий) с описанием ошибки и именем резервного ключа; при создании проекта в повреждённом режиме показано честное уведомление: *«Автозапись приостановлена для защиты исходных данных в localStorage (cpspu_studio_projects_v01).»*. |
| 9 | Корректные `CoherenceLink` проходят проверку | **PASS** | Unit-тест `validateProjectBundle` на seed-проекте `Свет в иллюминаторе` (и всех 5 seed-проектах). | `valid=true`, `warnings.length=0`. |
| 10 | `CoherenceLink` с отсутствующим `source` или `target` вызывает предупреждение | **PASS** | Unit-тест с `missing_src_art` и `missing_tgt_art`. | `valid=true`, `warnings.length=2`, обе ссылки упомянуты в предупреждениях. |
| 11 | Импорт проекта с нарушенной ссылкой не теряет остальные данные | **PASS** | Unit-тест и реальный импорт JSON-файла `dangling-link.json` через `<input type="file">` в браузере. | Проект «Импорт со сломанной связью» импортирован и сохранён (`linksCount: 1`, ссылка не удалена), показано toast-уведомление с предупреждениями по связям `(2)`. |

**Ошибки в консоли браузера:** `0` (`consoleErrors: []`).

---

## 3. Подтверждение сохранности данных и резервного копирования

- **Повреждённый исходный JSON:** при значении `"{broken-by-test"` и после попытки создания нового проекта в той же сессии `localStorage.getItem('cpspu_studio_projects_v01')` остался строго равен `"{broken-by-test"`.
- **Резервное копирование:** `localStorage.getItem('cpspu_studio_projects_v01_backup')` содержал точную копию исходной строки для всех трёх проверенных сценариев (`corrupt JSON`, `non-array JSON`, `partial_corrupt array`), с верификацией обратной записи в `createBackup()`.
- **Сохранность 5 seed-проектов:** все 5 предзагруженных проектов подтверждены без изменений (`test 9` и браузерный тест первого запуска).

---

## 4. Сравнение проверок сборки с Patch 02

| Команда | Patch 02 | Patch 03 |
|---------|----------|----------|
| `bun install --frozen-lockfile` | PASS (`no changes`, `10ms`) | **PASS** (`Checked 175 installs across 289 packages (no changes) [12.00ms]`) |
| `npm test` | PASS (`11/11`, `408.90 ms`) | **PASS** (`13/13`, `602.59 ms`) |
| `npm run lint` (`tsc --noEmit`) | PASS | **PASS** |
| `npm run build` (`vite build`) | PASS (2 неблокирующих предупреждения) | **PASS** (`Build succeeded`) |

*Примечание:* в Patch 03 сборка запускалась через `compile_applet` (`vite build`) — предупреждения `__dirname` в `vite.config.ts` и размер чанка не относятся к Patch 03 и не изменялись. Живые вызовы Gemini и `server.ts` в Patch 03 не затрагивались и повторно не запускались (`NOT RUN`).

---

## 5. Подтверждение ограничений

- Архитектура CPSPU Core / CCL / доменных модулей не менялась.
- `server.ts`, `server/ai/*`, API-контракты и зависимости не менялись.
- Пять seed-проектов не менялись.
- GitHub-операции, публикация и пересборка релизного архива не выполнялись.

Ожидаю проверки и дальнейших указаний владельца проекта.
