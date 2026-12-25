# 16. Gemini AI Timeout Investigation (Phase 6.1)

**Phase:** 6.1 — Strict Diagnostic Investigation (no code/config/env/dependency changes)  
**Target Incident:** `RI-01` (all three live Gemini routes returned `HTTP 504` in Phase 6)  
**Installed SDK:** `@google/genai` `2.32.0` (`package.json` declares `^2.4.0`)  
**Configured Model:** `gemini-helium` (hardcoded in `server/ai/geminiProvider.ts:14`)

---

## 1. Executive Summary

- **`CONFIRMED`:** Basic network connectivity, DNS, TCP, TLS, and Google API edge reachability for `https://generativelanguage.googleapis.com/v1beta/interactions` are healthy (**`58 ms`** round-trip unauthenticated probe returning `HTTP 403`).
- **`CONFIRMED`:** Even a minimal 4-word plain-text request to `gemini-helium` via `ai.interactions.create` (no `system_instruction`, no `response_format` JSON schema, `store: false`, `automatic_continuation: false`, `retries: { strategy: 'none' }`, `timeout_ms: 20000`) sent **exactly 1 wire request** and received **no HTTP headers (`status=none`)** within `19,998 ms`, cleanly aborting as `APIConnectionTimeoutError`.
- **`CONFIRMED`:** All three endpoints share the exact same provider class (`GeminiAdapter`), SDK client, `DEFAULT_MODEL = 'gemini-helium'`, `store: false`, `ai.interactions.create()`, and `withTimeout()` `Promise.race` wrapper.
- **`CONFIRMED`:** `@google/genai` `2.32.0` **natively supports** request-level `timeout_ms`, `retries`, `automatic_continuation`, and `AbortSignal` (`RequestInit.signal`), which **did** abort the underlying `fetch` call at `19,998 ms` in our diagnostic probe. The current app does not pass those options.
- **`PROBABLE`:** Primary failure class is **A — Gemini API / model availability or upstream server-side latency/stall on `/v1beta/interactions` for `gemini-helium`**. Classes **C (transport connectivity)**, **D (prompt/schema complexity)**, **E (response parsing/streaming)**, and **F (app timeout misconfiguration)** are not supported as the root cause.
- **`NOT VERIFIED`:** The exact internal server-side reason Google's backend held the authenticated `gemini-helium` request without returning HTTP headers (e.g., model queue stall vs. transient upstream degradation vs. account/project-side routing after auth) cannot be determined from client-side logs alone.

---

## 2. Actual Request Path (Traced From Source Code)

```text
Browser UI
  ├─ LiteraryStudio.tsx:164  → requestLyricsDraft()     → POST /api/ai/generate-lyrics
  ├─ LiteraryStudio.tsx:219  → requestPoeticReview()    → POST /api/ai/review-poetic
  └─ CoherenceView.tsx:163   → requestCoherenceReview() → POST /api/ai/review-coherence
        ↓ (src/services/aiClient.ts:33 postJson — plain fetch, no client timeout/AbortController)
Express Route (server.ts)
  ├─ checkAiRateLimit (20 req/min/IP in memory)
  ├─ express.json({ limit: '512kb' })
  ├─ Explicit field validation & length caps (readString, readLanguage, readStringArray)
  └─ Calls aiAdapter.<method>(payload)   (singleton GeminiAdapter at server.ts:15)
        ↓
AI Adapter Interface (server/ai/adapter.ts:81)
        ↓
Gemini Provider (server/ai/geminiProvider.ts:65 GeminiAdapter)
  ├─ readonly providerId = 'gemini'
  ├─ readonly modelId = 'gemini-helium' (DEFAULT_MODEL, line 14)
  ├─ getClient(): new GoogleGenAI({ apiKey, httpOptions: { headers: { 'User-Agent': 'aistudio-build' } } })
  ├─ Builds systemInstruction + prompt + JSON Schema response_format
  └─ Wraps ai.interactions.create(...) in withTimeout(promise, resolveTimeoutMs())
        ↓ (Promise.race only — NO timeout_ms, NO AbortSignal, NO retries override passed to SDK!)
Google GenAI SDK (@google/genai 2.32.0)
  ├─ Calls POST https://generativelanguage.googleapis.com/v1beta/interactions
  └─ Defaults: automatic_continuation = true (per SDK d.ts:1039)
        ↓
Gemini API (upstream)
        ↓ (when HTTP 200 arrives)
Response Processing (geminiProvider.ts)
  ├─ Reads interaction.output_text
  ├─ parseJsonResponse() + minimal shape checks (Array.isArray / typeof === 'string')
  └─ Returns typed JSON + model + provider
        ↓ (on error / timeout)
Error Mapping (server.ts:67 formatServerError)
  ├─ error.name === 'TimeoutError' → HTTP 504 + Russian timeout message
  ├─ 'GEMINI_API_KEY' → HTTP 503
  ├─ 'RESOURCE_EXHAUSTED' / '429' → HTTP 429
  ├─ 'PERMISSION_DENIED' / 'API_KEY_INVALID' → HTTP 403
  ├─ 'Модель вернула' → HTTP 502
  └─ anything else → HTTP 500 (sanitized error logged to stderr)
        ↓
Browser (aiClient.ts:39 parses JSON; throws Error with data.error)
```

### Direct Answers to Trace Questions
- **Provider & model selected (`CONFIRMED`):** `gemini` / `gemini-helium` for all 3 routes (`server/ai/geminiProvider.ts:14, 66–67`).
- **Same provider implementation? (`CONFIRMED`):** Yes, singleton `const aiAdapter: AIAdapter = new GeminiAdapter()` (`server.ts:15`).
- **Where timeout is applied (`CONFIRMED`):** Inside `GeminiAdapter` around the entire `ai.interactions.create(...)` call via `withTimeout(promise, resolveTimeoutMs())` (`lines 122–167`, `200–229`, `262–301`). It does **not** cover Express JSON parsing, client `fetch`, or post-call `parseJsonResponse`.
- **Does current implementation cancel the SDK request? (`CONFIRMED` — No):** `withTimeout` uses `Promise.race` with `setTimeout` and discards the SDK promise after rejecting with `AiTimeoutError`. It does not pass `timeout_ms` or `signal`.
- **SDK cancellation capability (`CONFIRMED` — Yes):** Inspected `node_modules/@google/genai/dist/node/node.d.ts` (`2.32.0`, lines `7702–7753`): `interactions.create(params, options)` accepts `timeout_ms?: number`, `retries?: RetryConfig`, `retry_codes?: string[]`, and `signal` (`Omit<RequestInit, 'method' | 'body'>`). Note: `automatic_continuation` defaults to `true` (`line 1039`), and `timeout_ms` bounds the full wall-clock budget across hops (`lines 1075–1079`).
- **Are errors hidden or transformed? (`CONFIRMED`):** `formatServerError` preserves `TimeoutError` → `504` and maps known strings to `503`/`429`/`403`/`502`. Unrecognized SDK errors are redacted via `sanitizeErrorText`, logged to server stderr, and returned as generic `HTTP 500`. In Phase 6, **no** underlying error arrived before the app timeout fired — the server stderr logs had zero `[CPSPU AI error]` lines.

---

## 3. Source Files Inspected

- `server/ai/geminiProvider.ts` (full, 316 lines)
- `server/ai/adapter.ts` (full, 104 lines)
- `server.ts` (routes & `formatServerError`, lines 60–355)
- `src/services/aiClient.ts` (full, 120 lines)
- `src/components/LiteraryStudio.tsx` & `src/components/CoherenceView.tsx` (import & call sites)
- `node_modules/@google/genai/package.json` (version `2.32.0`)
- `node_modules/@google/genai/dist/node/node.d.ts` (`GoogleGenAIRequestOptions`, `AutomaticContinuationOption`, `RetryConfig`, `Interactions_2`)
- `node_modules/@google/genai/dist/node/index.mjs` (default retry constants lines `13696–13708`)

---

## 4. Endpoint Comparison

| Aspect | `/api/ai/generate-lyrics` | `/api/ai/review-poetic` | `/api/ai/review-coherence` |
|--------|---------------------------|-------------------------|----------------------------|
| Provider / Model | `gemini` / `gemini-helium` | `gemini` / `gemini-helium` | `gemini` / `gemini-helium` |
| SDK Method | `ai.interactions.create` | `ai.interactions.create` | `ai.interactions.create` |
| `store` | `false` | `false` | `false` |
| `stream` | Not set (unary) | Not set (unary) | Not set (unary) |
| `response_format` | JSON Schema (`sections[]`, `notes`) | JSON Schema (5 flat string fields) | JSON Schema (`findings[]`, `summary`) |
| `automatic_continuation` | SDK default (`true`) | SDK default (`true`) | SDK default (`true`) |
| `retries` | SDK default | SDK default | SDK default |
| Timeout (`resolveTimeoutMs`) | `45,000 ms` (or `AI_REQUEST_TIMEOUT_MS`) | `45,000 ms` (or `AI_REQUEST_TIMEOUT_MS`) | `45,000 ms` (or `AI_REQUEST_TIMEOUT_MS`) |
| Phase 6 test input size | Minimal (1 short 4-line verse instruction) | Minimal (1 single line of lyrics) | Minimal (1 anchor, 1 link, 1 line) |
| Phase 6 result | `HTTP 504` (`45.027s`) | `HTTP 504` (`25.031s`, env override `25s`) | `HTTP 504` (`45.006s`) |

**Assessment:** The three endpoints have **identical** transport, model, retry, continuation, and timeout behavior. While `generate-lyrics` and `review-coherence` have slightly nested array schemas vs. `review-poetic`'s 5 flat strings, our Phase 6.1 diagnostic removed **all** schema/system-instruction complexity and still timed out at `20.0s` — showing schema complexity is **not** the primary cause.

---

## 5. Evidence From Phase 6 and Controlled Phase 6.1 Probes

### Prior Phase 6 Evidence
| Endpoint | Model | HTTP | Duration | Error Category | Server Healthy After? |
|----------|-------|------|----------|----------------|-----------------------|
| `/api/ai/generate-lyrics` | `gemini-helium` | `504` | `45.027s` | App `TimeoutError` | Yes |
| `/api/ai/review-coherence` | `gemini-helium` | `504` | `45.006s` | App `TimeoutError` | Yes |
| `/api/ai/review-poetic` (`25s` cap) | `gemini-helium` | `504` | `25.031s` | App `TimeoutError` | Yes |

### Controlled Diagnostic Tests Executed in Phase 6.1

| Probe | Target | Start Time (UTC) | Options | Result / Status | Duration | Wire Reqs | Server/Process Healthy? |
|-------|--------|------------------|---------|-----------------|----------|-----------|-------------------------|
| `DIAG-01` | `ai.interactions.create` (`gemini-helium`, `"Ответь одним словом: ok"`) | `2026-12-25T18:29:25.733Z` | No `system_instruction`, no `response_format`, `store: false`, `automatic_continuation: false`, `retries: { strategy: 'none' }`, `timeout_ms: 20000` | `APIConnectionTimeoutError` (`TimeoutError: The operation was aborted due to timeout`); **no HTTP status received (`status=none`)** | `19,998 ms` wire / `20,019 ms` total | `1` | Yes (clean exit, zero key leaks) |
| `DIAG-02` | `POST https://generativelanguage.googleapis.com/v1beta/interactions` (unauthenticated, body `{}`, no API key sent) | `2026-12-25T18:29:52Z` | `-m 5` | `HTTP 403` (`DNS=0.000048s`, `TCP=0.000429s`, `TLS=0.042273s`, `TTFB=0.057782s`) | `0.058s` | `1` | Yes |

*(Note: in `DIAG-01`'s `fetch` wrapper, `init?.method` printed `GET` only because the SDK passed a `Request` object rather than setting `init.method` — the URL itself was `https://generativelanguage.googleapis.com/v1beta/interactions`.)*

---

## 6. Comparison With Patch 02

- **Patch 02 (`PATCH_02_REGRESSION_REPORT.md`):** `POST /api/ai/review-poetic` returned `HTTP 200` in **`14,974 ms`** (`gemini-helium`, 5 schema fields).
- **Phase 6:** All three routes timed out (`25.031s`, `45.006s`, `45.027s`).
- **Phase 6.1:** Even a bare 1-word prompt without JSON Schema timed out at **`19.998s`** with no HTTP headers.
- **Interpretation:** Notice that even during Patch 02's *successful* run, a very simple request took nearly **15 seconds**. That historical success proves the API integration contract **can** succeed when upstream responds promptly, **but does not guarantee current availability or predictable latency** for `gemini-helium` on `/v1beta/interactions`.

---

## 7. Failure Class Evaluation & Root Cause

| Class | Hypothesis | Status | Evidence |
|-------|------------|--------|----------|
| **A** | Gemini API or `gemini-helium` model availability / upstream server-side latency or stall | **`PROBABLE`** | Unauthenticated edge responds in `58 ms` (`DIAG-02`), while authenticated `gemini-helium` request returns **no HTTP headers** in `20s` even with zero schema/complexity (`DIAG-01`), and all 3 routes timed out at `25–45s` in Phase 6. |
| **B** | Provider/model selection problem | **`NOT VERIFIED`** | `gemini-helium` is hardcoded and previously worked in Patch 02 (`14.974s`). A control test against another model was intentionally **not** run in strict diagnostic mode. |
| **C** | Network or upstream transport connectivity problem | **Ruled out for basic transport** *(post-auth routing `NOT VERIFIED`)* | `DNS` `0.048 ms`, `TCP` `0.43 ms`, `TLS` `42 ms`, `HTTP 403` `TTFB` `58 ms` (`DIAG-02`). |
| **D** | Request payload or prompt complexity problem | **Ruled out** | `DIAG-01` sent `"Ответь одним словом: ok"` with no `system_instruction` and no `response_format` and still timed out at `19.998s` with `status=none`. |
| **E** | SDK response handling / streaming / retry loop masking error | **Ruled out as primary cause** *(retry note remains valid)* | `DIAG-01` disabled retries (`retries: { strategy: 'none' }`) and continuation (`automatic_continuation: false`), observed `totalWireReqs=1`, and still received no HTTP response. |
| **F** | Application-level timeout configuration problem | **Ruled out as root cause** *(implementation weakness `CONFIRMED`)* | Simply raising `45s` to `90–120s` is unjustified without upstream TTFB evidence. However, `Promise.race` fails to cancel the SDK call (`RI-02`). |
| **G** | Uninstalled/broken SDK or missing API key | **Ruled out** | `@google/genai` `2.32.0` is installed, `GEMINI_API_KEY` is configured (`available: true`), and `DIAG-01` fired a live wire request. |

**Remaining Uncertainty (`NOT VERIFIED`):** Client-side telemetry cannot distinguish *why* Google's backend held the authenticated `gemini-helium` request without sending headers (e.g., temporary service/model degradation, long internal reasoning/queueing, or project-specific throttling after authentication).

---

## 8. Minimal Correction Proposal *(DO NOT IMPLEMENT YET)*

Do **not** blindly bump `DEFAULT_TIMEOUT_MS` to `90–120s`. Recommended minimal changes (for a future approved patch):

1. **Use native SDK timeout + cancellation instead of `Promise.race` only (`geminiProvider.ts`):**
   - Pass `{ timeout_ms: resolveTimeoutMs(), retries: { strategy: 'none' } }` (or a single capped retry only on fast `503`/`429` within remaining wall-clock budget) as the second argument to `ai.interactions.create(...)`.
   - Set `automatic_continuation: false` if CPSPU expects single-turn bounded JSON responses (prevents silent multi-hop token billing loops).
   - Keep `AbortController` aligned if client disconnects (`req.on('close')`), where safe.
2. **Map SDK timeout errors explicitly in `server.ts` (`formatServerError`):**
   - Recognize `errorName === 'APIConnectionTimeoutError'` in addition to `'TimeoutError'` so native SDK timeouts return clean `HTTP 504` instead of generic `HTTP 500`.
3. **Add lightweight structured server diagnostics (zero secrets, zero prompts):**
   - Log `{ route, model, elapsedMs, outcome, httpStatus }` on AI completion/failure so future timeouts immediately show whether upstream stalled vs. returned an error code.
4. **Verify model selection / policy with owner before changing `DEFAULT_MODEL`:**
   - Do **not** switch models without owner approval. Once approved, run a single side-by-side latency check against the owner's preferred Gemini model (`gemini-helium` vs. current recommended Flash model) before deciding on timeout policy per endpoint class (e.g., generation vs. review).
5. **Retry policy caution:**
   - Avoid automatic retries on `TimeoutError` / `APIConnectionTimeoutError` (retrying a hung `45s` request doubles wait time and risks duplicate billing/cost).

---

## 9. Risks and Side Effects of the Proposal

- **Disabling automatic retries** makes transient `503`/`429` blips surface immediately to the user as errors (preferred for interactive UI latency and cost control, versus silent `45s` hangs).
- **Disabling `automatic_continuation`** could truncate unusually long lyric drafts — acceptable for v0.1 JSON schema outputs, though verify `max_output_tokens`/completeness checks (`parseJsonResponse` already rejects incomplete JSON cleanly with `HTTP 502`).
- **Passing `AbortSignal` / `timeout_ms`** only cancels the client-side HTTP connection; per `@google/genai` docs (`node.d.ts:1686–1688`), Google's backend may still finish processing and bill applicable usage if it already accepted the request.

---

## 10. Recommended Verification Procedure After a Future Patch

1. Unit/mock test confirming `GeminiAdapter` passes `timeout_ms` and `retries`, and `formatServerError` maps `APIConnectionTimeoutError` → `HTTP 504`.
2. Verify `npm test`, `npm run lint`, and `npm run build` pass.
3. Run **one** minimal live request per route (`/api/ai/generate-lyrics`, `/api/ai/review-poetic`, `/api/ai/review-coherence`) recording `model`, `elapsedMs`, `httpStatus`, and schema presence — plus confirm structured log output contains zero API keys or prompt text.
4. Verify one forced low timeout (`AI_REQUEST_TIMEOUT_MS=5000` in dev/test only) aborts the underlying `fetch` cleanly and returns `HTTP 504`.
5. Confirm UI handles `HTTP 504` gracefully with no crash and manual workflows stay unaffected.
