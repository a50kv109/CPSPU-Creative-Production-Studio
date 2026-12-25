# AUDIT_README.md — CPSPU Creative Studio v0.1

**Название:** CPSPU Creative Studio  
**Версия:** `0.1.0` (MVP, подготовлено для независимого технического аудита)  
**Назначение:** рабочая среда для осознанного создания музыкальных и мультимедийных произведений с ИИ. Не является конкурентом Suno и не заявляет прямую интеграцию с Suno API.

---

## 1. Архитектура

Приложение построено по 5-слойной схеме:

1. **CPSPU Core (`src/core/`)** — чистая детерминированная TypeScript-логика без зависимостей от React и AI SDK:
   - `types.ts` — строгие модели данных с **тремя независимыми осями статусов**: `ProjectStatus`, `TaskStatus`, `ArtifactStatus` (а также `CoherenceCheckStatus` и `AudioCapabilityStatus`).
   - `dag.ts` — валидация ациклического графа задач (`validateDag`, алгоритм Кана) и генерация адаптивного `TaskPlan` под сценарии `A–F` (для `instrumental` текстовые и вокальные шаги автоматически получают `not_applicable`).
   - `artifacts.ts` — неизменяемые версии артефактов (`v1 → v2 → ...`), защита прошлых `keep`/`approved`-версий, фиксация `ArtifactProvenance`, append-only `EventLog`.
   - `ccl.ts` — слой связности (`CoherenceAnchor` с историей замещений, `CoherenceLink`, локальный `ChangeImpact` с фильтрацией по `fragment_ref`, качественные `CoherenceFinding` и обязательный `tension_rationale` для `intentional_tension`).
   - `prosody.ts` — контракт `LanguageProsodyAdapter` со встроенными правилами (`ru`, `uk`, `en`, `other`), подсчётом ориентировочных слогов, поиском канцеляризмов/возможных калек и `diffLyricsSections`.
   - `export.ts` — адаптер экспорта (`JSON` `CPSPUProjectBundle`, `Markdown`-досье, `External Prompt Pack`), `validateProjectBundle` и строгий валидатор импорта JSON (`format_version`, схема, защита от `null`-элементов).
   - `storage.ts` — интерфейс `ProjectRepository` и реализация `LocalStorageRepository` (безопасный разбор JSON, сохранение валидных проектов при частичной порче массива, обработка ошибок записи и `getLastError()`).
   - `fixtures.ts` — 5 предзагруженных творческих проектов (`CPSPU-001` «Свет в иллюминаторе», `CPSPU-002` «Млечный путь», «Де квіти співають», «Бабусина біостанція», «Через звёзды — к тебе»).
2. **Domain Modules** — встроенные студийные модули (`Literary Studio`, `Music Studio`, базовый `MultimediaSection` с `CharacterPassport` и `VisualPassport`).
3. **Creative Coherence Layer (`CoherenceView.tsx` + `src/core/ccl.ts`)** — якоря, связи, точечная пометка `needs_recheck`, намеренные контрасты (`intentional_tension`) без сводного числового балла (TDI).
4. **Server & AI Adapter (`server.ts`, `server/ai/`)** — Express-сервер с маршрутами `/api/*` (лимит тела `512kb`, проверка входных полей и лимиты длины, rate limiting `20 req/min` на IP, таймаут `45с`, санитизация ошибок, `X-Content-Type-Options: nosniff`, `404` для неизвестных `/api/*`), абстракцией `AIAdapter` и реализацией `GeminiAdapter` (`@google/genai` `ai.interactions.create`, модель `gemini-helium`, `store: false`, JSON Schema `response_format`, ключ `process.env.GEMINI_API_KEY` только на сервере). Маршрут `/api/audio/generate` честно возвращает `501` со статусом `unavailable`.
5. **Workbench UI (`src/App.tsx`, `src/components/`)** — интерфейс на React 19 + Tailwind CSS v4 с 6 рабочими областями.

---

## 2. Структура каталогов в архиве

```text
.
├── AUDIT_README.md                  # Настоящий документ для аудита
├── .env.example                     # Шаблон переменных окружения (без секретов)
├── .gitignore
├── bun.lock                         # Lock-файл зависимостей
├── index.html                       # Точка входа HTML и шрифты (Manrope, Lora, IBM Plex Mono)
├── metadata.json                    # Метаданные приложения
├── package.json                     # Зависимости и скрипты запуска/сборки
├── server.ts                        # Express-сервер, прокси /api/* и Vite middleware
├── tsconfig.json                    # Конфигурация TypeScript
├── vite.config.ts                   # Конфигурация Vite
├── server/
│   └── ai/
│       ├── adapter.ts               # Контракт AIAdapter и честный AudioAdapter (unavailable)
│       └── geminiProvider.ts        # Провайдер Gemini (@google/genai Interactions API)
├── src/
│   ├── App.tsx                      # Оболочка Workbench (6 областей, сохранение, импорт/экспорт)
│   ├── index.css                    # Tailwind v4 тема и базовые стили
│   ├── main.tsx                     # Вход React
│   ├── components/
│   │   ├── BriefView.tsx            # Creative Brief и ProjectPassport
│   │   ├── WorkflowView.tsx         # Creative Workflow (TaskPlan DAG)
│   │   ├── LiteraryStudio.tsx       # Редактор секций, версии, diff, Poetic Integrity Review
│   │   ├── MusicStudio.tsx          # MUS-MCG, драматургия, AAM-V3 вокал, статус аудио
│   │   ├── MultimediaSection.tsx    # Паспорта персонажа и визуала (сценарий F)
│   │   ├── CoherenceView.tsx        # CCL: якоря, связи, ChangeImpact, intentional_tension
│   │   ├── RegistryView.tsx         # Artifact Registry & Review + EventLog
│   │   ├── NewProjectModal.tsx      # Создание нового проекта (сценарии A–F)
│   │   ├── ExportModal.tsx          # Экспорт Prompt Pack / Markdown / JSON
│   │   └── ui/
│   │       ├── Modal.tsx            # Доступный модальный диалог (без window.alert/confirm)
│   │       └── StatusText.tsx       # Текстовые статусные подписи (zero-pill)
│   ├── core/
│   │   ├── artifacts.ts             # Версионирование, provenance, EventLog
│   │   ├── ccl.ts                   # ChangeImpact, superseding якорей, intentional_tension
│   │   ├── core.test.ts             # Unit-тесты ядра (node:test)
│   │   ├── dag.ts                   # Валидация DAG и маршруты по WorkType
│   │   ├── export.ts                # Экспорт JSON/MD/Prompt Pack и валидатор импорта
│   │   ├── fixtures.ts              # 5 предзагруженных творческих проектов
│   │   ├── prosody.ts               # LanguageProsodyAdapter (ru, uk, en, other)
│   │   ├── storage.ts               # ProjectRepository + LocalStorageRepository
│   │   └── types.ts                 # Доменные TypeScript-модели
│   └── services/
│       └── aiClient.ts              # Клиент браузера к /api/* (без импорта @google/genai)
└── docs/
    ├── implementation_plan.md       # Сводный план Phase 0
    └── phase0/                      # 12 документов исследования и аудита Phase 0
        ├── CPSPU_TARGET_ARCHITECTURE.md
        ├── DATA_MODEL_PROPOSAL.md
        ├── DEVELOPMENT_ROADMAP.md
        ├── ENGINEERING_AUDIT.md
        ├── IMPLEMENTATION_TASK_BREAKDOWN.md
        ├── MODULE_INTEGRATION_PLAN.md
        ├── MVP_SCOPE_AND_EXCLUSIONS.md
        ├── RISKS_AND_OPEN_QUESTIONS.md
        ├── SOURCE_REPOSITORY_AUDIT.md
        ├── TECHNICAL_STACK_DECISION.md
        ├── TEST_AND_ACCEPTANCE_PLAN.md
        └── UI_UX_PLAN.md
```

---

## 3. Инструкции по установке и локальному запуску

**Требования:** Node.js `>= 20` (рекомендуется `bun` для воспроизводимой установки по `bun.lock` либо `npm`).

1. Установите зависимости:
   - Воспроизводимая установка по имеющемуся `bun.lock` (в рабочей копии непустой, ~67 КБ):
     ```bash
     bun install --frozen-lockfile
     ```
   - Либо через `npm` (файл `package-lock.json` в проекте не создавался; используется единый `bun.lock`):
     ```bash
     npm install
     ```

2. Скопируйте шаблон переменных окружения (для работы без ИИ-генерации ключ не обязателен — ручной режим, версии, CCL и экспорт полностью работают):
   ```bash
   cp .env.example .env
   ```
   Для включения серверных вызовов Gemini задайте реальный `GEMINI_API_KEY` в `.env` (файл `.env` исключён из Git). Опционально можно задать `AI_REQUEST_TIMEOUT_MS` (диапазон `5000..120000`, по умолчанию `45000` мс).

3. Запустите dev-сервер (Express + Vite middleware на порту `3000`):
   ```bash
   npm run dev
   ```
   Откройте в браузере: `http://localhost:3000`.

4. Production-сборка и запуск:
   ```bash
   npm run build
   NODE_ENV=production npm run start
   ```

---

## 4. Запуск тестов и проверки типов

- **Unit-тесты ядра (`node:test` через `tsx`):**
  ```bash
  npm test
  ```
  *(эквивалентно прямому запуску `npx tsx --test src/core/core.test.ts`)*
- **Проверка типов TypeScript:**
  ```bash
  npm run lint
  ```
- **Сборка фронтенда Vite:**
  ```bash
  npm run build
  ```

---

## 5. Реализованные функции (v0.1)

- Управление проектами (создание под сценарии A–F, переключение, редактирование `ProjectPassport` и `CreativeBrief`).
- Три строго разделённые оси статусов: `ProjectStatus`, `TaskStatus`, `ArtifactStatus`.
- Адаптивный `TaskPlan` DAG с проверкой циклов; для `instrumental` (сценарий E) вокальные и текстовые этапы автоматически помечаются `not_applicable`.
- `Literary Studio`: секционный редактор (`section_id`), подсчёт ориентировочных слогов, заметки дыхания/просодии, создание неизменяемых версий (`v1 → v2`) с `revision_reason` и `changed_fragment_refs`, просмотр прошлой версии, формальный блок `Poetic Integrity Review` (без числового балла).
- `Music Studio`: музыкальный паспорт (`MUS-MCG`), сегменты драматургии (`MUSICAL_DRAMATURGY_PROFILE_V1`), вокальный профиль (`AAM-V3`), явный баннер `AudioAdapter: unavailable`.
- Базовые карточки `CharacterPassport` и `VisualPassport` для мультимедийных проектов (сценарий F).
- `Creative Coherence Layer`: якоря связности (`active`/`superseded`), связи артефактов и фрагментов, автоматическая локальная пропагация `ChangeImpact` (`needs_recheck` только по затронутым связям), качественные находки с обязательным `tension_rationale` для `intentional_tension`.
- `Artifact Registry & Review`: неизменяемые версии, фильтрация, инспектор JSON/`ArtifactProvenance`, смена статусов без удаления истории, журнал `EventLog`.
- Локальное автосохранение (`localStorage`), валидируемый импорт JSON и экспорт в `JSON`, `Markdown`-досье и `External Prompt Pack`.
- Серверный прокси `Express` + `AIAdapter` (`GeminiAdapter` на `gemini-helium`, без утечки ключей в браузер).
- 5 предзагруженных творческих проектов в `src/core/fixtures.ts`.

---

## 6. Известные ограничения и незавершённые функции

1. **Аудиогенерация отсутствует:** `AudioAdapter` возвращает статус `unavailable` (`HTTP 501` на `/api/audio/generate`). Прямой интеграции с Suno API в v0.1 нет; вместо этого формируется текстовый `Prompt Pack`.
2. **Недоступность 4 исходных GitHub-репозиториев на Phase 0:** `SPU-Framework`, `SPU-Framework-Agentic`, `belov-fiber-sdk` и `Ukrainian-Poetry-Studio` не были найдены в публичном индексе, поэтому их код не переиспользовался и не домысливался (см. `docs/phase0/SOURCE_REPOSITORY_AUDIT.md`).
3. **Украинский языковой адаптер (`uk`):** использует встроенные базовые проверки (ориентировочные слоги и небольшой список вероятных калек) плюс инструкции естественности речи для AI-ревью (`sourceStatus: 'built_in_rules'`). Словарный анализ ударений и рифм не реализован до подключения внешнего модуля `Ukrainian-Poetry-Studio`.
4. **Локальное хранилище:** проекты сохраняются только в `localStorage` конкретного браузера (без облачной синхронизации и аккаунтов). Для переноса используйте экспорт/импорт JSON.
5. **Отложено вне MVP:** DSP-анализ аудио, нотный редактор, генерация обложек/видео, автономный агентский планировщик, hash-chain синхронизация.
6. **Публикация:** проект не опубликован и не размещён на GitHub.

---

## 7. Фактически выполненные проверки и их результаты

| Проверка | Команда / способ | Фактический результат |
|----------|------------------|-----------------------|
| Unit-тесты ядра | `npm test` (`tsx --test src/core/core.test.ts`) | **PASS** — 11 из 11 тестов прошли (исходные 8 + 3 теста стабилизации: все 5 seed-проектов проходят `validateProjectBundle`, отклонение неверного `format_version`/`schema_version`/`null`-элементов/`version: 0`, безопасная работа `LocalStorageRepository` с битым JSON, смешанными валидными/битыми записями и ошибкой записи). |
| Проверка типов | `npm run lint` (`tsc --noEmit`) | **PASS** — ошибок нет. |
| Сборка Vite | `npm run build` (`vite build`) | **PASS** — сборка успешна. |
| Проверка утечки ключей/SDK в клиентском бандле | `grep -rnE 'GEMINI_API_KEY\|AIza\|@google/genai' dist/assets/ dist/index.html` | **PASS** — совпадений не найдено (`CLIENT_BUNDLE_CLEAN`). |
| Проверка Express-маршрутов | HTTP-запросы к `http://127.0.0.1:3000` после `restart_dev_server` | **PASS** — `GET /api/ai/status` → `200` (`gemini-helium`, `audio: unavailable`, `nosniff`); `POST /api/audio/generate` → `501`; `POST /api/ai/generate-lyrics {}` → `400`; `POST /api/ai/review-poetic` (битый JSON) → `400`; `POST /api/ai/generate-lyrics` (`>512kb`) → `413`; `GET /api/nonexistent` → `404` JSON; `GET /` → `200` HTML. |
| Живой браузер (до Stabilization Patch 01) | `playwright-cli` (`1440×900` и `390×844`) | **PASS** (предыдущий прогон) — проверены `Creative Brief`, `Literary Studio`, `Music Studio`, `Coherence Layer`, `Registry & Review`, сценарий TC-03 (`verse_2` → `v2`, `needs_recheck` только на `lnk_light_v2_music`). После Stabilization Patch 01 повторный браузерный прогон не выполнялся (UI-код не менялся). |
| Реальные генеративные вызовы Gemini | `/api/ai/generate-lyrics`, `/api/ai/review-poetic`, `/api/ai/review-coherence` | **НЕ ВЫПОЛНЯЛИСЬ** в автоматизированной проверке (проверены валидация запросов, лимит размера и таймаут-обёртка в коде). |
| Проверка лимита 429 (`rate limit`) живым нагрузочным прогоном | Серия >20 запросов `/api/ai/*` | **НЕ ВЫПОЛНЯЛАСЬ** (чтобы не расходовать внешнюю квоту Gemini; логика ограничений реализована в `server.ts`). |
| Проверка кнопки `/api/audio/generate` в UI | Нажатие кнопки «Проверить статус» | **НЕ ВЫПОЛНЯЛАСЬ** в браузерном прогоне (эндпоинт проверен напрямую HTTP-запросом: `501 unavailable`). |

---

## 8. Гигиена репозитория и секреты

- В `.gitignore` исключены `node_modules/`, `build/`, `dist/`, `coverage/`, `.env*` (кроме `.env.example`), `.playwright-cli/`, `.aistudio/`, `.tempmediaStorage/`, `public/*.zip` и `*.metadata.json`.
- Файл `.env.example` содержит только названия переменных с плейсхолдерами без реальных ключей.
- `public/CPSPU-Creative-Studio-v0.1-audit.zip` (сформированный до Stabilization Patch 01) не удалялся, но исключён из Git через `.gitignore`; при необходимости его следует пересобрать отдельно после подтверждения владельцем.
