# 06. CPSPU AI Integration

This document describes the server-side AI proxy, `AIAdapter` abstraction, `GeminiAdapter` implementation, request protections, and honest `AudioAdapter` status. No API keys or secrets are included.

---

## 1. Architecture & Secret Boundary

- **Browser client (`src/services/aiClient.ts`):** Sends plain JSON requests to local `/api/*` endpoints using `fetch`. Never imports `@google/genai` and never reads `GEMINI_API_KEY`.
- **Express proxy (`server.ts`):** Handles validation, payload size limits, rate limiting, security headers, timeout/error mapping, and delegates to `AIAdapter`.
- **Adapter contract (`server/ai/adapter.ts`):** Provider-agnostic interface (`AIAdapter`) defining `isAvailable()`, `getUnavailableReason()`, `getAudioStatus()`, `generateLyricsDraft()`, `reviewPoeticIntegrity()`, and `reviewCoherence()`.
- **Gemini provider (`server/ai/geminiProvider.ts`):** Implements `AIAdapter` using `@google/genai` (`ai.interactions.create`), model `gemini-helium`, `store: false`, `httpOptions.headers['User-Agent'] = 'aistudio-build'`, and strict JSON Schema `response_format`.
- **Key storage:** `GEMINI_API_KEY` is read exclusively from server-side `process.env.GEMINI_API_KEY` (documented with a placeholder in `.env.example`, ignored via `.gitignore`). Verified absent from `dist/assets/` and `dist/index.html` (`CLIENT_BUNDLE_CLEAN`).

---

## 2. API Endpoints (`server.ts`)

| Method | Path | Purpose | Rate Limit | Success / Expected Status |
|--------|------|---------|------------|---------------------------|
| `GET` | `/api/ai/status` | Reports provider availability, model ID (`gemini-helium`), unavailable reason, and `audio` status (`unavailable`). | No | `200 OK` |
| `POST` | `/api/ai/generate-lyrics` | Generates structured lyric sections (`section_id`, `kind`, `label`, `lines`, optional `prosody_notes`) + `notes`. | Yes (`20/min/IP`) | `200 OK` |
| `POST` | `/api/ai/review-poetic` | Runs 3-level `Poetic Integrity Review` + `Poetic-to-Music Fit` (qualitative notes, no numeric scores). | Yes (`20/min/IP`) | `200 OK` |
| `POST` | `/api/ai/review-coherence` | Analyzes anchors, links, lyrics, music, and vocal summaries for coherence findings and `suggested_intentional_tension`. | Yes (`20/min/IP`) | `200 OK` |
| `POST` | `/api/audio/generate` | Honest audio stub endpoint (explicitly unavailable in v0.1). | No | `501 Not Implemented` (`status: 'unavailable'`, `audioUrl: null`) |
| `*` | `/api/*` (unmatched) | Prevents unknown API requests from falling back to SPA `index.html`. | No | `404 Not Found` JSON |

---

## 3. Input Validation & Request Limits

Raw `req.body` is **never** forwarded to `GeminiAdapter`. Each handler constructs a typed request object using explicit helpers (`isPlainObject`, `readString`, `readLanguage`, `readStringArray`):

- **Body size limit:** `express.json({ limit: '512kb' })` — larger payloads return `HTTP 413`; malformed JSON returns `HTTP 400`.
- **Language allowlist:** `'ru' | 'uk' | 'en' | 'other'` (defaults to `'ru'` if omitted or unrecognized).
- **Field caps:**
  - `/api/ai/generate-lyrics`: `title` (required, non-empty, `<= 200`), `instruction` (required, non-empty, `<= 4,000`), `artisticGoal` (`<= 2,000`), `scene` (`<= 4,000`), `emotionalCenter` (`<= 2,000`), `narrativePerspective` (`<= 1,000`), `languageGuidelines` (`<= 1,000`), `existingSectionsText` (`<= 20,000`), `exclusions` (string array, `<= 50` items, `<= 200` chars each).
  - `/api/ai/review-poetic`: `title` (required, `<= 200`), `lyricsText` (required, non-empty, `<= 20,000`), `languageGuidelines` (`<= 1,000`), `musicSummary` (`<= 6,000`), `vocalSummary` (`<= 4,000`).
  - `/api/ai/review-coherence`: `title` (required, non-empty, `<= 200`), `workType` (`<= 60`), `anchorsText` (`<= 8,000`), `linksText` (`<= 8,000`), `lyricsText` (`<= 20,000`), `musicSummary` (`<= 6,000`), `vocalSummary` (`<= 4,000`).

---

## 4. Rate Limiting, Timeouts & Security Headers

- **Rate limiter (`checkAiRateLimit`):** In-memory per-IP sliding window (`20` requests per `60,000 ms`) across POST `/api/ai/*` routes. Exceeding the limit returns `HTTP 429` with a `Retry-After` header. Map entries are pruned when size exceeds `5,000` keys.
  - *Limitation:* Because buckets live in process memory, limits reset on server restart and are not shared across multiple server replicas.
- **Request timeout (`withTimeout` in `geminiProvider.ts`):** Defaults to `45,000 ms`, configurable via `AI_REQUEST_TIMEOUT_MS` (bounded to `5,000..120,000 ms`). Rejects with `TimeoutError`, mapped to `HTTP 504` in `server.ts`.
  - *Limitation:* Uses `Promise.race` rather than an `AbortSignal` passed into the SDK call, so the underlying network promise may continue settling after the client receives `504`.
- **Headers:** `app.disable('x-powered-by')` and `X-Content-Type-Options: nosniff` on all `/api` routes.

---

## 5. Error Handling & Sanitization

`formatServerError` maps failures to clean HTTP statuses and Russian messages while redacting potential credential patterns (`AIza...`, `GEMINI_API_KEY=...`, `Bearer ...`, `key=...`) via `sanitizeErrorText`:

| Condition | HTTP Status | Behavior |
|-----------|-------------|----------|
| Missing `GEMINI_API_KEY` | `503` | Fixed safe message pointing to `Settings > Secrets`. |
| `TimeoutError` | `504` | Timeout explanation with seconds elapsed. |
| `RESOURCE_EXHAUSTED` / `429` | `429` | Quota exceeded message. |
| `PERMISSION_DENIED` / `API_KEY_INVALID` | `403` | Rejected API key message. |
| Empty, unparseable, or incomplete model JSON (`parseJsonResponse` + shape checks) | `502` | Clean error message; raw model text is not echoed back. |
| Unhandled SDK/server errors | `500` | Generic message to client; sanitized text logged to server stderr only. |

---

## 6. `AudioAdapter` Status

`getUnavailableAudioStatus()` in `server/ai/adapter.ts` always returns:
- `status: 'unavailable'`
- `provider: 'none'`
- `reason`: explicit Russian notice stating that v0.1 has no connected audio generator and no direct Suno integration, recommending export of the structured `Prompt Pack`.

Both the UI (`MusicStudio.tsx`) and `POST /api/audio/generate` (`HTTP 501`) surface this status honestly without mocking or faking audio output.
