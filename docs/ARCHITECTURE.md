# Архитектура CPSPU Creative Studio (`v0.1.0`)

Подробные схемы, поля моделей и результаты проверок находятся в [`docs/FINAL_V01/02_CPSPU_ARCHITECTURE.md`](FINAL_V01/02_CPSPU_ARCHITECTURE.md) и [`docs/FINAL_V01/03_CPSPU_DATA_MODEL.md`](FINAL_V01/03_CPSPU_DATA_MODEL.md). Этот документ даёт сжатый обзор для знакомства с репозиторием.

---

## Общая структура

CPSPU запускается как единый Node.js/Express-процесс (`server.ts`), обслуживающий SPA-клиент на React 19 и серверный API-прокси (`/api/*`).

```text
Браузер (React 19 + Tailwind CSS v4 + src/core/)
  ├── 6 рабочих областей: Brief · Workflow · Literary · Music · Coherence · Registry
  ├── Детерминированное ядро (DAG, версии, CCL, просодия, экспорт/импорт)
  └── Локальное хранение + бэкап (window.localStorage)
          │
          │ fetch JSON (/api/*) — без ключей и SDK в клиентском бандле
          ▼
Express-прокси (server.ts)
  ├── Лимит тела 512kb, валидация полей, rate-limit 20 req/min/IP
  ├── Заголовки nosniff (на /api/*), отключение x-powered-by, санитизация ошибок
  └── server/ai/adapter.ts (AIAdapter + AudioAdapter: unavailable)
          │
          ├── server/ai/geminiProvider.ts (GeminiAdapter → generativelanguage.googleapis.com/v1beta/interactions)
          └── POST /api/audio/generate → HTTP 501 (unavailable)
```

---

## Слои и расположение файлов

| Слой | Путь | Назначение |
|------|------|------------|
| **CPSPU Core** | `src/core/` | Чистая TypeScript-логика без React и AI SDK (`types.ts`, `dag.ts`, `artifacts.ts`, `ccl.ts`, `prosody.ts`, `export.ts`, `storage.ts`, `fixtures.ts`, `core.test.ts`). |
| **Рабочие студии** | `src/components/` | `BriefView`, `WorkflowView`, `LiteraryStudio`, `MusicStudio`, `MultimediaSection`, `CoherenceView`, `RegistryView`, `ExportModal`, `NewProjectModal`, `ui/`. |
| **Клиент AI-прокси** | `src/services/aiClient.ts` | Тонкая обёртка над `fetch('/api/...')`. |
| **Сервер и адаптеры** | `server.ts`, `server/ai/` | Валидация запросов, лимиты, проксирование к `GeminiAdapter`, честный `unavailable` ответ для аудио. |

---

## Ключевые архитектурные границы

- **Три независимые оси статусов:** `ProjectStatus`, `TaskStatus` и `ArtifactStatus` не смешиваются.
- **План работ без лишней обёртки:** задачи хранятся напрямую как `tasks: TaskNode[]` в `CPSPUProjectBundle` (концептуальный `TaskPlan`).
- **Локальное хранение (`LocalStorageRepository`):** ключи `cpspu_studio_projects_v01`, `cpspu_studio_projects_v01_backup`, `cpspu_studio_active_project_v01`. При повреждении данных срабатывает блокировка автозаписи (`autoSaveBlocked = true`).
- **Статус AI-адаптера:** `GeminiAdapter` использует `GEMINI_API_KEY` и модель `gemini-helium` через **Gemini Developer API** (`/v1beta/interactions`). В проверках Phase 6 и Phase 6.2 зафиксированы таймауты (`504`) и отдельный пользовательский `403 PERMISSION_DENIED` — подробности в [`docs/FINAL_V01/17_API_COMPATIBILITY_AUDIT.md`](FINAL_V01/17_API_COMPATIBILITY_AUDIT.md).
- **Статус аудио:** `AudioAdapter` честно возвращает `unavailable` (`provider: 'none'`, `HTTP 501`).
