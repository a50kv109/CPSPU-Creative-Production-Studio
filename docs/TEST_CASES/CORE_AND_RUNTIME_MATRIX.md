# Матрица тестов и верификации CPSPU `v0.1.0`

Сводка честно разделяет автоматические unit-тесты, выполненные браузерные smoke-проверки, ручные/предыдущие прогоны и непроверенные/проблемные сценарии. Полные протоколы находятся в [`docs/FINAL_V01/08_CPSPU_TEST_REPORT.md`](../FINAL_V01/08_CPSPU_TEST_REPORT.md), [`14_RUNTIME_VERIFICATION_REPORT.md`](../FINAL_V01/14_RUNTIME_VERIFICATION_REPORT.md) и [`17_API_COMPATIBILITY_AUDIT.md`](../FINAL_V01/17_API_COMPATIBILITY_AUDIT.md).

---

## 1. Автоматические unit-тесты (`src/core/core.test.ts` — `13/13 PASS`)

Запуск: `npm test` (`tsx --test src/core/core.test.ts`).

| № | Проверяемый сценарий | Результат |
|---|----------------------|-----------|
| 1 | Валидация DAG (ациклические планы и отклонение циклов) | **PASS** |
| 2 | Сценарий E (`instrumental`) переводит текст и вокал в `not_applicable` | **PASS** |
| 3 | Иммутабельное версионирование сохраняет `keep`/`approved` версии | **PASS** |
| 4 | **`TC-03`:** `ChangeImpact` помечает только связи, ссылающиеся на `verse_2` | **PASS** |
| 5 | Замена якоря (`supersedeAnchor`) сохраняет предыдущий как `superseded` | **PASS** |
| 6 | `intentional_tension` требует непустой `tension_rationale` | **PASS** |
| 7 | Адаптеры просодии `ru`/`uk` честно маркируют `built_in_rules` | **PASS** |
| 8 | **`TC-07 / TC-08`:** round-trip JSON экспорта/импорта и честный Prompt Pack | **PASS** |
| 9 | Все 5 предзагруженных проектов проходят `validateProjectBundle` | **PASS** |
| 10 | Импорт отклоняет неверный `format_version`, схему, `version: 0` и `null` | **PASS** |
| 11 | `LocalStorageRepository` безопасно обрабатывает битый/смешанный JSON и ошибки записи | **PASS** |
| 12 | Patch 03: состояния `empty`/`ok`/`partial_corrupt`/`corrupt`, бэкап, блокировка, sticky error | **PASS** |
| 13 | Patch 03: висячие `CoherenceLink` дают `warnings` без блокировки импорта | **PASS** |

---

## 2. Production runtime и браузерные smoke-тесты (Phase 6)

| Область | Сценарии | Результат |
|---------|----------|-----------|
| Production-раздача (`NODE_ENV=production`) | `GET /`, JS/CSS, SPA-fallback, `GET /api/ai/status`, `404` для неизвестного `/api/*` | **PASS** |
| Браузер (`playwright-cli`, `1440×900`) | `BS-01`–`BS-13`: старт, 6 разделов, 5 сидов, создание, редактирование, reload, экспорт JSON/MD/Prompt Pack, импорт JSON, защита битого `localStorage`, статус `AudioAdapter: unavailable` (`501`) | **13/13 PASS** |
| Безопасность API | Malformed JSON (`400`), missing field (`400`), `>512kb` (`413`), rate-limit (21-й POST → `429`), `CLIENT_BUNDLE_CLEAN` | **PASS** |

---

## 3. Живые проверки AI и известные пробелы

| Проверка | Статус | Примечание |
|----------|--------|------------|
| `POST /api/ai/generate-lyrics` (Phase 6) | **FAIL (`504`)** | Таймаут `45.027s`, без утечки ключа |
| `POST /api/ai/review-coherence` (Phase 6) | **FAIL (`504`)** | Таймаут `45.006s`, без утечки ключа |
| `POST /api/ai/review-poetic` (Phase 6 диагностика, `25s`) | **FAIL (`504`)** | Таймаут `25.031s` *(в Patch 02 был `200` за `14.974s`)* |
| Пользовательский `403 PERMISSION_DENIED` | **Зафиксирован владельцем** | Отказ авторизации к `generativelanguage.googleapis.com` (отдельно от таймаута) |
| Отсутствующий `GEMINI_API_KEY` (`HTTP 503`) | **NOT VERIFIED** | В среде ключ был настроен |
| Независимый прогон на стороне владельца | **NOT VERIFIED** | Рекомендуется после публикации/получения репозитория |
| Автоматизированный E2E (CI) | **NOT PRESENT** | В репозитории только unit-тесты |
