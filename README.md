<p align="center">
  <img src="assets/branding/cpspu-banner.jpg" alt="CPSPU — cosmic music staff transforming into harmonic sound waves" width="100%" />
</p>

<p align="center">
  <img src="assets/branding/cpspu-logo.jpg" alt="CPSPU logo mark — treble clef morphing into an acoustic wave inside an orbit" width="112" />
</p>

<h1 align="center">🎼 CPSPU — Creative Production SPU</h1>

<p align="center">
  <em>Where Poetry Meets Music &amp; Technology.</em>
</p>

<p align="center">
  <strong>A modular framework for human–AI collaborative creation of poetry, songs, musical concepts and multimedia works.</strong>
</p>

<p align="center">
  <img src="assets/branding/badges/version.svg" alt="version: v0.1.0" />
  <img src="assets/branding/badges/tests.svg" alt="unit tests: 13/13 pass" />
  <img src="assets/branding/badges/audio.svg" alt="AudioAdapter: unavailable" />
  <img src="assets/branding/badges/gemini.svg" alt="Gemini API: 403/504 noted" />
</p>

<p align="center">
  <code>CPSPU-Creative-Production-Studio</code> · <strong>CPSPU v0.1.0 — Initial Creative Foundation</strong>
</p>

---

## 1. Название и краткое описание

**🎼 CPSPU — Creative Production SPU** — модульная творческая рабочая среда, в которой поэзия, музыка, ритм, визуальные образы и технологии объединяются в единый процесс совместной работы человека и ИИ.

Репозиторий предназначен для хранения исходной версии **`CPSPU-Creative-Production-Studio` (`v0.1.0`)** — действующего локального фундамента с прозрачной архитектурой, иммутабельными версиями, слоем творческой связности (CCL), экспортом структурированных промпт-пакетов и честным обозначением границ возможностей.

**Навигация по документации:**
[Принципы](docs/PRINCIPLES.md) · [Архитектура](docs/ARCHITECTURE.md) · [Творческая модель](docs/CREATIVE_MODEL.md) · [CCL](docs/CCL.md) · [Roadmap](docs/ROADMAP.md) · [ADR](docs/DECISIONS/README.md) · [Матрица тестов](docs/TEST_CASES/CORE_AND_RUNTIME_MATRIX.md) · [Технический пакет `FINAL_V01`](docs/FINAL_V01/01_CPSPU_SYSTEM_OVERVIEW.md) · [Patch 04A](docs/POST_PUBLICATION/PATCH_04A_REPORT.md)

---

## 2. Философия CPSPU

> **Human creativity leads. Technology assists. Art remains the purpose.**

CPSPU строится вокруг семи принципов (полный текст — в [`docs/PRINCIPLES.md`](docs/PRINCIPLES.md)):

1. **Автор остаётся владельцем художественного замысла.**
2. **ИИ помогает, но не подменяет авторскую волю.**
3. **Сохранение индивидуальности произведения важнее формального выравнивания.**
4. **Связность не означает единообразие** — намеренные художественные контрасты поддерживаются через `intentional_tension` с обязательным обоснованием (`tension_rationale`).
5. **История изменений и авторские версии должны сохраняться.**
6. **Архитектура не должна зависеть от одного поставщика ИИ.**
7. **Нереализованные возможности должны честно обозначаться** как `planned`, `experimental` или `unavailable`.

---

## 3. Назначение проекта

CPSPU решает практические задачи осознанного создания песен, стихотворений и мультимедийных концепций:

- удерживает замысел, ограничения, сцену, эмоциональный центр и критерии готовности в одном типизированном проекте (`CPSPUProjectBundle`);
- заменяет перезапись черновиков неизменяемыми версиями (`v1 → v2 → ...`) с записью происхождения (`ArtifactProvenance`);
- отслеживает влияние локальных правок на связанные части произведения (`ChangeImpact` и `needs_recheck`);
- отказывается от фиктивных числовых «индексов качества» в пользу предметных качественных разборов;
- защищает локальные данные автора от молчаливой перезаписи при повреждении `localStorage`;
- формирует честный **External Prompt Pack** для внешних аудиогенераторов, не выдавая описание за готовый звук.

---

## 4. Возможности и фактическое состояние реализации

**Текущий статус: `CPSPU v0.1.0 — Initial Creative Foundation` (`READY WITH KNOWN LIMITATIONS`)**

| Область | Статус в `v0.1.0` | Подробности |
|---------|-------------------|-------------|
| **Ядро (`src/core/`)** | Реализовано · проверено (`13/13` unit-тестов) | DAG, сценарии `A–F`, 3 оси статусов, версии артефактов, `ChangeImpact`, `intentional_tension`, просодия (`built_in_rules`), экспорт/импорт. |
| **Рабочие студии UI** | Реализовано · проверено (`13/13` browser smoke) | `Creative Brief`, `Creative Workflow`, `Literary Studio`, `Music Studio`, `Coherence Layer`, `Registry & Review`. |
| **5 предзагруженных проектов** | Реализовано · проверено | Русскоязычные, украиноязычные и мультимедийные примеры (`src/core/fixtures.ts`). |
| **Защита `localStorage`** | Реализовано · проверено | 4 состояния загрузки (`empty` / `ok` / `partial_corrupt` / `corrupt`), бэкап `cpspu_studio_projects_v01_backup`, блокировка автозаписи, предупреждения о висячих ссылках. |
| **Экспорт / Импорт** | Реализовано · проверено | `JSON` (`cpspu-project` `0.1.0`), `Markdown` досье и `External Prompt Pack`. |
| **Express API-прокси** | Реализовано · проверено | Лимит тела `512kb`, валидация полей, rate-limit `20 req/min/IP`, `404` JSON, санитизация ошибок, чистый клиентский бандл. |
| **Gemini AI (`/api/ai/*`)** | **Реализовано · в runtime `403 / 504` зафиксированы** | `GeminiAdapter` (`gemini-helium`) обращается к **Gemini Developer API** (`/v1beta/interactions`). В Phase 6 запросы завершились по таймауту `504`; отдельно зафиксирован пользовательский `403 PERMISSION_DENIED`. Проблема **не** объявляется исправленной — см. [раздел 11](#11-конфигурация-и-подключение-ai) и [`17_API_COMPATIBILITY_AUDIT.md`](docs/FINAL_V01/17_API_COMPATIBILITY_AUDIT.md). |
| **Генерация / DSP-анализ аудио** | **`unavailable`** | `AudioAdapter` возвращает `unavailable` (`provider: 'none'`), `POST /api/audio/generate` отвечает `HTTP 501`. Прямой интеграции с Suno нет. |
| **Словарная просодия, облачная БД, E2E CI** | **`planned`** | В `v0.1.0` просодия опирается только на встроенные эвристические правила (`built_in_rules`); хранение локальное в браузере. |

---

## 5. Архитектура CPSPU

Приложение работает как единый Node.js/Express-процесс (`server.ts`), обслуживающий SPA на React 19 и защищённый серверный API-прокси (`/api/*`). Подробный обзор — в [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), схемы — в [`docs/FINAL_V01/02_CPSPU_ARCHITECTURE.md`](docs/FINAL_V01/02_CPSPU_ARCHITECTURE.md).

```text
CPSPU-Creative-Production-Studio/
├── assets/branding/          # Баннер, логотип, векторная эмблема и локальные SVG-значки
├── src/
│   ├── core/                 # Чистое доменное ядро (DAG, версии, CCL, просодия, экспорт, storage, fixtures, core.test.ts)
│   ├── components/           # 6 студийных представлений, модальные окна и общие UI-компоненты
│   └── services/aiClient.ts  # Клиентский fetch-адаптер к /api/* (без ключей и SDK)
├── server.ts                 # Express-сервер, лимиты, валидация, раздача Vite / dist/
├── server/ai/                # Контракт AIAdapter, GeminiAdapter и честный AudioAdapter: unavailable
├── docs/                     # Принципы, архитектура, творческая модель, CCL, roadmap, ADR, тесты и FINAL_V01/ (01–17)
└── .env.example              # Шаблон переменных окружения (без секретов)
```

В `CPSPU` строго разделены три оси статусов: **`ProjectStatus`** (готовность всего произведения), **`TaskStatus`** (ход шага в DAG) и **`ArtifactStatus`** (`draft` / `keep` / `approved` / `superseded`).

---

## 6. Creative Coherence Layer (CCL)

**CCL** (`src/core/ccl.ts`, `src/components/CoherenceView.tsx`) удерживает художественную связность между замыслом, текстом, музыкой, вокалом и визуальным рядом — не сглаживая намеренные контрасты автора.

- **`CoherenceAnchor`** — смысловые опоры; при обновлении прежняя опора сохраняется со статусом `superseded`.
- **`CoherenceLink`** — направленные связи с поддержкой фрагментов (`verse_2`, `chorus_1` и др.) и неблокирующими предупреждениями при висячих ссылках.
- **`ChangeImpact`** — локализованная отметка `needs_recheck` только для реально затронутых связей и задач.
- **`intentional_tension`** — явная фиксация художественного контраста с обязательным обоснованием (`tension_rationale`).

Подробнее — в [`docs/CCL.md`](docs/CCL.md).

---

## 7. Literary Studio, Music Studio, Multimedia Projects

Музыка в CPSPU — равноправное ядро творческой модели наряду с поэзией и визуальными концепциями (подробнее — в [`docs/CREATIVE_MODEL.md`](docs/CREATIVE_MODEL.md)):

- **Literary Studio (`src/components/LiteraryStudio.tsx`):** секционный редактор текста (`intro`, `verse`, `pre_chorus`, `chorus`, `bridge`, `outro`, `spoken`, `other`), **Lyrics & Prosody** (встроенные правила `ru` / `uk` / `en` / `other`), diff редакций, качественный **Poetry-to-Music Fit** и опциональные AI-черновик/рецензия.
- **Music Studio (`src/components/MusicStudio.tsx`):** **Songwriting** и **Musical Concept Design** (`MUS-MCG`: жанровая смесь, BPM, размер, тональность/лад, плотность, кривая напряжения, инструментовка), **Rhythm and Structure** (драматургические сегменты), **Character Voice and Musical Identity** (`AAM-V3` вокальный профиль) и подготовка **External Prompt Pack** для внешних генераторов музыки. *Собственный синтез и DSP-анализ аудио недоступны (`AudioAdapter: unavailable`, `HTTP 501`).*
- **Multimedia Projects (`src/components/MultimediaSection.tsx`):** в сценарии `multimedia` добавляются паспорта персонажей (`CharacterPassport`) и визуальная концепция (`VisualPassport`).

---

## 8. Примеры творческих сценариев

| Код | `WorkType` | Пример из предзагруженных проектов (`src/core/fixtures.ts`) |
|-----|------------|-------------------------------------------------------------|
| **A** | `song_new` | «Свет в иллюминаторе» (`ru`) · «Де квіти співають» (`uk`) |
| **B** | `poem_to_song` | «Млечный путь» (`ru`) — адаптация готового стихотворения |
| **C** | `music_for_lyrics` | Проектирование музыкальной концепции вокруг утверждённого текста |
| **D** | `partial_revision` | «Бабусина біостанція» (`uk`) — локальная ревизия с `ChangeImpact` |
| **E** | `instrumental` | Инструментальная композиция (шаги текста и вокала автоматически `not_applicable`) |
| **F** | `multimedia` | «Через звёзды — к тебе» (`ru`) — песня + персонаж + визуальный паспорт |

---

## 9. Технологический стек

- **Frontend:** React `^19.0.1`, React DOM `^19.0.1`, Tailwind CSS `^4.3.3` (`@tailwindcss/vite`), `lucide-react` `^0.546.0`
- **Build & Tooling:** Vite `^8.3.0`, `@vitejs/plugin-react` `^6.1.1`, TypeScript `^7.0.2`, `tsx` `^4.21.0`, `esbuild` `^0.25.0`, `autoprefixer` `^10.4.21`
- **Backend:** Express `^4.21.2`, `dotenv` `^17.2.3`, `@google/genai` `^2.4.0` *(установлена `2.32.0`, строго на сервере)*
- **Tests:** встроенный `node:test` через `tsx --test src/core/core.test.ts`
- **Lockfile:** `bun.lock` (`67,709` байт — присутствует в рабочей копии; после Patch 04A требуется явно убедиться, что файл синхронизирован на GitHub `main`)
- **CI (подготовлен):** [`.github/workflows/ci.yml`](.github/workflows/ci.yml) — минимальный workflow (frozen Bun install, `npm test`, `npm run lint`, `npm run build`); *на GitHub Actions ещё не запускался*

*Метаданные пакета (Patch 04A):* `package.json` обновлён до `"name": "cpspu-creative-production-studio"` и `"version": "0.1.0"`.

---

## 10. Установка и запуск

### Предварительные требования
- **Bun** (проверено с `bun v1.4.5` и `bun.lock`) и/или Node.js + npm для запуска скриптов.
- Современный браузер с включённым `localStorage`.
- *(Опционально)* ключ `GEMINI_API_KEY` — все ручные сценарии, версии, CCL, просодия и экспорт работают без него.

### Установка зависимостей
```bash
bun install --frozen-lockfile
```

### Запуск в режиме разработки (Express + Vite middleware)
```bash
npm run dev
```
Откройте `http://localhost:3000` (или порт из `PORT`).

### Сборка и запуск в режиме production
```bash
npm run build
NODE_ENV=production npm run start
```
> Скрипт `npm start` запускает `tsx server.ts` и **не** задаёт `NODE_ENV=production` автоматически. Проверено в Phase 6: `GET /`, JS/CSS-бандлы, SPA-fallback и API работают корректно (`200 OK`, неизвестный `/api/*` → `404 JSON`). Для process-менеджеров рекомендуется прямой запуск `./node_modules/.bin/tsx server.ts` (см. `RI-03`).

### Проверки качества
| Команда | Назначение |
|---------|------------|
| `npm test` | 13 unit-тестов ядра, экспорта, CCL и защиты `localStorage` |
| `npm run lint` | Проверка типов TypeScript (`tsc --noEmit`) |
| `npm run build` | Production-сборка клиентского бандла в `dist/` |
| `npm run clean` | Удаление `dist` и `server.js` |

---

## 11. Конфигурация и подключение AI

Скопируйте `.env.example` в локальный `.env` (он исключён в `.gitignore`). **Никогда не коммитьте реальные ключи, токены или файлы `.env`.**

| Переменная | Обязательность | По умолчанию | Назначение |
|------------|----------------|--------------|------------|
| `GEMINI_API_KEY` | Опционально *(только для AI-маршрутов)* | — | Серверный ключ **Gemini Developer API** (в Google AI Studio задаётся в **Settings > Secrets**, локально — в `.env`). |
| `PORT` | Опционально | `3000` | Порт Express-сервера на `0.0.0.0`. |
| `NODE_ENV` | Опционально | dev-режим | При `'production'` Express раздаёт собранный `dist/`. |
| `AI_REQUEST_TIMEOUT_MS` | Опционально | `45000` | Таймаут AI-запросов в мс (`5000`–`120000`). |
| `DISABLE_HMR` | Опционально | `false` | `'true'` отключает HMR/watching в Vite (для AI Studio). |
| `APP_URL` | Есть в `.env.example`, не читается в коде | — | Шаблонная переменная окружения Google AI Studio. |

### Фактический статус интеграции Gemini API (Phase 6–6.2)
- Используемая поверхность: `@google/genai@2.32.0` → **Gemini Developer API** (`POST https://generativelanguage.googleapis.com/v1beta/interactions`), модель **`gemini-helium`**, `store: false`.
- По официальной документации Google, `gemini-helium` поддерживается и на **Gemini Developer API** (по `GEMINI_API_KEY`), и на **Gemini Enterprise Agent Platform / Vertex AI** (`aiplatform.googleapis.com`, по Google Cloud IAM/ADC), но эти две поверхности не взаимозаменяемы по авторизации.
- **Текущие открытые проблемы (не исправлялись в данном этапе):**
  1. Отдельно зафиксирован пользовательский **`HTTP 403 PERMISSION_DENIED`** для `generativelanguage.googleapis.com` (проблема прав проекта/ключа, а не таймаут).
  2. В Phase 6 и 6.1 все три живых маршрута (`/api/ai/generate-lyrics`, `/api/ai/review-coherence`, `/api/ai/review-poetic`) завершились по таймауту (`HTTP 504`, `status=none`); у `gemini-helium` по умолчанию действует `thinking_level: high`, который текущий `geminiProvider.ts` не переопределяет.
  3. `isAvailable()` проверяет лишь наличие непустого `GEMINI_API_KEY`, но не права доступа к модели; `withTimeout` использует `Promise.race` без отмены через SDK `timeout_ms`/`AbortSignal`; `formatServerError` не маппит `APIConnectionTimeoutError`.

Подробный разбор — в [`docs/FINAL_V01/16_AI_TIMEOUT_INVESTIGATION.md`](docs/FINAL_V01/16_AI_TIMEOUT_INVESTIGATION.md) и [`docs/FINAL_V01/17_API_COMPATIBILITY_AUDIT.md`](docs/FINAL_V01/17_API_COMPATIBILITY_AUDIT.md).

---

## 12. Известные ограничения

- **`AudioAdapter: unavailable`:** нет генерации звука, DSP-анализа и прямой интеграции с Suno (`HTTP 501`).
- **Только локальное хранение:** данные живут в `localStorage` одного браузера (~5 МБ), без облачной синхронизации и без встроенного UI для экспорта/восстановления ключа `cpspu_studio_projects_v01_backup`.
- **Базовая просодия (`built_in_rules`):** нет словарей ударений/морфологии и движка рифм.
- **Ограничения AI и сервера:** `403`/`504` на живых вызовах Gemini (см. выше), in-memory rate-limit сбрасывается при рестарте, `Promise.race` без `AbortSignal`, импорт с совпадающим `passport.id` заменяет проект без диалога подтверждения.
- **Прочее:** `nosniff` выставляется только на `/api/*`; кнопка «Проверить статус» в `Music Studio` вызывает `501` в консоли браузера; два неблокирующих предупреждения `vite build` (`__dirname` и чанк `637.16 kB`); `bun.lock` отсутствовал в первой публикации на GitHub (см. [Patch 04A](docs/POST_PUBLICATION/PATCH_04A_REPORT.md)); нет автоматизированных E2E-тестов.

Полный реестр — в [`docs/FINAL_V01/09_CPSPU_KNOWN_LIMITATIONS.md`](docs/FINAL_V01/09_CPSPU_KNOWN_LIMITATIONS.md) и [`docs/FINAL_V01/15_RUNTIME_ISSUE_REGISTER.md`](docs/FINAL_V01/15_RUNTIME_ISSUE_REGISTER.md).

---

## 13. Roadmap

Основные вехи отражены в [`docs/ROADMAP.md`](docs/ROADMAP.md):
- **`v0.1.0` (готово):** доменное ядро, 6 студийных областей, CCL, защита `localStorage`, JSON/Markdown/Prompt Pack, 13 unit-тестов и 13/13 browser smoke.
- **Ближайший этап стабилизации:** проверка прав ключа/проекта для Gemini API, настраиваемый `GEMINI_MODEL`, явный `thinking_level`, нативный `timeout_ms` + `APIConnectionTimeoutError` → `504`, мелкий housekeeping.
- **`v0.2+` (`planned` / `experimental` / `unavailable`):** опциональный `AudioAdapter`, словарная просодия, глубокая валидация и транзитивный `ChangeImpact`, UI восстановления бэкапов, автоматизированные E2E-тесты, визуальный редактор DAG.

---

## 14. Принципы участия в проекте

При любых доработках и предложениях просим придерживаться [семи принципов CPSPU](docs/PRINCIPLES.md):
- сохранять строгие границы слоёв (`src/core/` без React и AI SDK) и контракт `AIAdapter`;
- не добавлять фиктивные числовые рейтинги художественного качества и не выдавать описания за сгенерированное аудио;
- сопровождать изменения детерминированными тестами (`npm test`, `npm run lint`, `npm run build`);
- не коммитить секреты, `.env`, кэши, `dist/`, `node_modules/` и временные архивы;
- честно документировать ограничения и непроверенные сценарии.

---

## 15. Лицензия

Лицензия репозитория **пока не определена** (файл `LICENSE` намеренно отсутствует). До явного выбора и публикации лицензии владельцем проекта код, документацию и графические материалы не следует считать свободно распространяемыми или разрешёнными для произвольной переработки. Подробнее — в [`docs/LICENSING_STATUS.md`](docs/LICENSING_STATUS.md).

---

<p align="center">
  <img src="assets/branding/cpspu-emblem.svg" alt="CPSPU Creative Production SPU vector emblem" width="280" />
</p>
