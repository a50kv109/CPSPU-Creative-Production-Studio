# ADR-004: Серверная граница `AIAdapter` и изоляция `GEMINI_API_KEY`

- **Статус:** Accepted (`v0.1.0`) — *runtime Gemini API: `403 / 504` зафиксированы в Phase 6–6.2*
- **Область:** `server.ts`, `server/ai/adapter.ts`, `server/ai/geminiProvider.ts`, `src/services/aiClient.ts`

## Контекст
Прямые вызовы AI SDK из браузера раскрывают API-ключ и жёстко привязывают клиентское ядро к одному поставщику.

## Решение
- Инкапсулировать провайдер за серверным интерфейсом `AIAdapter`.
- Вызывать `@google/genai` (`ai.interactions.create`, модель `gemini-helium`, `store: false`) исключительно в `server/ai/geminiProvider.ts`, читая `GEMINI_API_KEY` из `process.env`.
- Ограничить маршруты `/api/ai/*` лимитом тела `512kb`, строгой валидацией полей, rate-limit `20 req/min/IP`, таймаутом (`45s` по умолчанию) и санитизацией ошибок.

## Последствия
- Клиентский бандл полностью чист от секретов и `@google/genai` (`CLIENT_BUNDLE_CLEAN`).
- *Открытые вопросы Phase 6.1–6.2:* пользовательский `403 PERMISSION_DENIED` требует проверки прав проекта/ключа; таймауты `status=none` на `gemini-helium` связаны с возможным влиянием `thinking_level: high` по умолчанию и/или задержкой upstream; обёртка `Promise.race` подлежит замене на нативный `timeout_ms` в будущем Patch 04. Подробности: [`../FINAL_V01/17_API_COMPATIBILITY_AUDIT.md`](../FINAL_V01/17_API_COMPATIBILITY_AUDIT.md).
