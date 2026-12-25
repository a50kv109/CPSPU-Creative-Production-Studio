# ADR-002: Честный статус `AudioAdapter: unavailable` и `External Prompt Pack`

- **Статус:** Accepted (`v0.1.0`)
- **Область:** `server/ai/adapter.ts`, `server.ts`, `src/core/export.ts`, `src/components/MusicStudio.tsx`

## Контекст
В `v0.1.0` не подключён внешний сервис генерации аудио (прямая интеграция с Suno отсутствует). Подмена отсутствующей генерации фиктивным плеером или текстовым описанием нарушила бы принцип честности CPSPU.

## Решение
- Реализовать `getUnavailableAudioStatus()` (`status: 'unavailable'`, `provider: 'none'`).
- Оставить маршрут `POST /api/audio/generate` явной заглушкой с ответом **`HTTP 501 Not Implemented`** и `audioUrl: null`.
- Оформить экспорт **`External Prompt Pack`** (стиль, вокал, текст с маркерами секций, исключения и явный блок `[ВАЖНО]`) для ручного использования во внешних генераторах.

## Последствия
- Пользователь получает честную обратную связь в UI и API.
- *Замечание Phase 6 (`RI-05`):* клик по кнопке «Проверить статус» в `MusicStudio` вызывает `POST /api/audio/generate` (`501`), что логируется браузером как `[ERROR]` в консоли, хотя интерфейс отображает статус корректно.
