# Архитектурные решения (ADR) — CPSPU `v0.1.0`

Здесь зафиксированы ключевые инженерные решения, **фактически реализованные** в `v0.1.0`.

| ID | Решение | Статус |
|----|---------|--------|
| [ADR-001](ADR-001-decoupled-status-axes.md) | Разделение `ProjectStatus`, `TaskStatus` и `ArtifactStatus` | Accepted (v0.1.0) |
| [ADR-002](ADR-002-honest-audio-and-prompt-pack.md) | Честный `AudioAdapter: unavailable` и экспорт `External Prompt Pack` | Accepted (v0.1.0) |
| [ADR-003](ADR-003-local-first-backup-and-lock.md) | Защита `localStorage`: 4 состояния, резервный ключ и блокировка автозаписи | Accepted (Patch 03) |
| [ADR-004](ADR-004-provider-adapter-boundary.md) | Серверный контракт `AIAdapter` и изоляция `GEMINI_API_KEY` | Accepted (v0.1.0) *(runtime AI: 403/504 noted)* |
