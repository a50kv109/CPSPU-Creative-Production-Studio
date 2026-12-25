# 14. Runtime Verification Report (CPSPU Creative Studio v0.1)

**Phase:** 6 — Runtime Verification  
**Environment:** Linux container, `NODE_ENV=production` serving built `dist/` bundle via Express (`tsx server.ts`), headless Chromium via `playwright-cli` (`1440×900`).  
**Strict Rules Honored:** No source code, architecture, UI, data models, dependencies, or seed projects were modified. No defects were fixed. No GitHub operations, deployments, or ZIP archives were created. No API keys or secrets were printed or copied.

---

## 1. Tests Executed Directly in Phase 6

### 1.1 Production Runtime Checks

| Test ID | Description | Execution Method | Expected Result | Actual Result | Status | Evidence / Log Reference | Notes |
|---------|-------------|------------------|-----------------|---------------|--------|--------------------------|-------|
| `RT-01` | Production server startup (`NODE_ENV=production`) | `NODE_ENV=production PORT=3005 npm run start` (and `PORT=3007`/`3008` via `./node_modules/.bin/tsx server.ts`) | Server starts cleanly on configured port without crash | `CPSPU Creative Studio listening on http://localhost:3005` (and `:3007`, `:3008`); zero crashes | **PASS** | `.playwright-cli/prod-server.log`, `prod-smoke.log` | `npm run start` wrapper did not forward `SIGTERM` to child `tsx` process; see `RI-03`. |
| `RT-02` | Main page served (`GET /`) | `curl -sS -D - http://127.0.0.1:3005/` | `HTTP 200`, `text/html`, valid SPA shell | `HTTP/1.1 200 OK`, `Content-Type: text/html; charset=UTF-8`, `<!doctype html><html lang="ru">` | **PASS** | `.playwright-cli/prod-index.html` | `X-Powered-By` absent; `X-Content-Type-Options: nosniff` not set on non-API routes (`RI-04`). |
| `RT-03` | Static JS & CSS bundles served | `curl -I` on asset URLs parsed from `dist/index.html` | `HTTP 200` with JS/CSS `Content-Type` | JS `/assets/index-CTE4Txr6.js` `200 OK` (`637,167` B); CSS `/assets/index-CFuDqjkt.css` `200 OK` (`23,842` B) | **PASS** | Shell stdout | Matches Phase 5 `vite build` output. |
| `RT-04` | SPA fallback route | `curl GET /nonexistent-view` | `HTTP 200`, `text/html` (serves `index.html`) | `HTTP=200 CT=text/html; charset=UTF-8` | **PASS** | Shell stdout | Express 4 `app.get('*', ...)` path confirmed at runtime. |
| `RT-05` | Status endpoint (`GET /api/ai/status`) | `curl -sS -D - http://127.0.0.1:3005/api/ai/status` | `HTTP 200`, JSON with provider/model/audio status, `nosniff` | `HTTP 200 OK`, `X-Content-Type-Options: nosniff`, `available: true`, `provider: "gemini"`, `model: "gemini-helium"`, `audio.status: "unavailable"` | **PASS** | Shell stdout | Confirms `GEMINI_API_KEY` is configured in env without exposing its value. |
| `RT-06` | Unknown API route | `curl GET /api/does-not-exist` | `HTTP 404` JSON (not SPA HTML) | `HTTP=404`, `{"error":"API-маршрут не найден."}` | **PASS** | Shell stdout | Prevents HTML fallback on missing API paths. |

### 1.2 Browser Smoke Test (13 Required Scenarios, Production Build on `127.0.0.1:3007`)

| Test ID | Scenario | Execution Method | Expected Result | Actual Result | Status | Evidence / Log Reference | Notes |
|---------|----------|------------------|-----------------|---------------|--------|--------------------------|-------|
| `BS-01` | Opens without fatal error | `playwright-cli open` + console/pageerror check | `0` page errors, `0` console errors | `0` errors, `0` warnings on initial load (only React DevTools info) | **PASS** | `.playwright-cli/console-2026-12-25T18-12-29-694Z.log` | Tested on production `dist/` served by Express. |
| `BS-02` | Main workspace visible | Snapshot + screenshot (`1440×900`) | Sidebar, header, and active view visible | All controls visible; heading «Паспорт проекта и творческий бриф» rendered cleanly | **PASS** | `.playwright-cli/phase6-prod-home.png` | Clean visual layout, zero overlaps. |
| `BS-03` | All 6 main application areas accessible | Sequential click on all 6 nav buttons | Each view renders substantive content (`>80` chars) | `Creative Brief: true`, `Creative Workflow: true`, `Literary Studio: true`, `Music Studio: true`, `Coherence Layer: true`, `Registry & Review: true` | **PASS** | `playwright-cli run-code` stdout | Zero errors switching views. |
| `BS-04` | Existing seed projects open | Iterate `Активный проект` `<select>` | All 5 seeds load with matching titles | `seedCount: 5`; all 5 matched («Свет в иллюминаторе», «Млечный путь», «Де квіти співають», «Бабусина біостанція», «Через звёзды — к тебе») | **PASS** | `playwright-cli run-code` stdout | Verified all 5 bundled fixtures. |
| `BS-05` | Create new project | Click «Новый», fill title `"Phase6 Smoke Project"`, submit | New project becomes active | Title input updated to `"Phase6 Smoke Project"` | **PASS** | `playwright-cli run-code` stdout | Modal flow works smoothly. |
| `BS-06` | Edit and save project | Fill `Художественная цель` with `"Проверка сохранения Phase 6"` | Saved in `localStorage` | `cpspu_studio_projects_v01` contained edited string before reload | **PASS** | `playwright-cli run-code` stdout | Auto-save fires cleanly. |
| `BS-07` | Reload preserves saved data | `page.reload()` + read form inputs | Title and edited goal survive reload | Reloaded `"Phase6 Smoke Project"` and `"Проверка сохранения Phase 6"` | **PASS** | `playwright-cli run-code` stdout | Persisted in browser storage. |
| `BS-08` | JSON export works | Open `Экспорт`, click download on JSON tab | Valid `cpspu-project` JSON file downloaded | Downloaded `proj_my3b71jf_07o1bo.cpspu.json` (`4,657` B); `format=cpspu-project`, `version=0.1.0`, `title=Phase6 Smoke Project` | **PASS** | `.playwright-cli/phase6-export.json` | Real browser `download` event verified. |
| `BS-09` | JSON import works | Modify exported JSON (`id: proj_phase6_imported`, `title: Phase6 Imported Project`) & upload via `<input type="file">` | Project loads in UI, saves to `localStorage`, survives reload | `importedTitle: "Phase6 Imported Project"`, `importPersisted: true`, `reloadedImportedTitle: "Phase6 Imported Project"` | **PASS** | `.playwright-cli/phase6-import.json` + stdout | Real file input import + reload verified. |
| `BS-10` | Markdown export works | Click download on Markdown tab | Valid `.md` dossier downloaded with project title | Downloaded `proj_my3b71jf_07o1bo.dossier.md` (`1,243` B); `hasTitle=true`, `# Phase6 Smoke Project` | **PASS** | `.playwright-cli/phase6-export.md` | Real browser download verified. |
| `BS-11` | Prompt Pack export works | Click download on Prompt Pack tab | Structured `.txt` with honest Suno notice | Downloaded `proj_my3b71jf_07o1bo.prompt-pack.txt` (`522` B); contains `[STYLE & INSTRUMENTATION PROMPT]`, `[VOCAL CHARACTER DIRECTION]`, `[LYRICS WITH SECTION MARKERS]`, `[CONSTRAINTS & EXCLUSIONS]`, and `[ВАЖНО]` notice about no Suno integration | **PASS** | `.playwright-cli/phase6-export-prompt.txt` | Honest messaging verified verbatim. |
| `BS-12` | Corrupted storage does not silently overwrite original data | Set `cpspu_studio_projects_v01` to `"{corrupt-phase6-check"`, clear backup, reload, create `"Blocked Write Check"` project | Primary unchanged, backup matches raw verbatim, `role="alert"` banner shown, writes blocked | `corruptPrimaryPreserved: true`, `corruptBackupMatches: true`, `corruptAlertHasBackupKey: true`; banner and red toast clearly state auto-save is paused | **PASS** | `.playwright-cli/phase6-corrupt-banner.png` + console warnings | Original damaged string untouched after project-creation attempt. |
| `BS-13` | Audio generation clearly marked unavailable | Open `Music Studio`, inspect notice, click «Проверить статус» | Honest `unavailable` message; `HTTP 501` from backend | Banner reads «Аудиогенерация недоступна в v0.1 (AudioAdapter: unavailable)»; clicking «Проверить статус» called `POST /api/audio/generate` → `HTTP 501` and rendered `Статус: unavailable...` | **PASS** | `.playwright-cli/phase6-music-audio.png` + console log | Browser naturally logs `[ERROR] Failed to load resource: 501` (`RI-05`). |

### 1.3 Live AI API Verification (`GEMINI_API_KEY` confirmed configured — never printed)

| Test ID | Endpoint | Execution Method | Expected Result | Actual Result | Status | Evidence / Log Reference | Notes |
|---------|----------|------------------|-----------------|---------------|--------|--------------------------|-------|
| `AI-01` | `POST /api/ai/generate-lyrics` (`45s` default timeout) | Minimal Russian prompt via `curl` on `PORT=3006` | `HTTP 200` structured JSON (`sections`, `notes`), zero key leak | **`HTTP 504 Gateway Timeout`** after `45.027s`; `{"error":"Превышено время ожидания ответа AI-сервиса (45 с)."}`; `KEY_LEAK_IN_BODY=false`; `X-Content-Type-Options: nosniff` | **FAIL** *(timeout)* | `.playwright-cli/ai1-body.json`, `ai1-headers.txt` | Timeout handler works cleanly, **but live generation did not return within 45s**. See `RI-01`. |
| `AI-02` | `POST /api/ai/review-coherence` (`45s` default timeout) | Minimal Russian prompt via `curl` on `PORT=3006` | `HTTP 200` structured JSON (`summary`, `findings`), zero key leak | **`HTTP 504 Gateway Timeout`** after `45.006s`; `{"error":"Превышено время ожидания ответа AI-сервиса (45 с)."}`; `KEY_LEAK_IN_BODY=false`; `X-Content-Type-Options: nosniff` | **FAIL** *(timeout)* | `.playwright-cli/ai2-body.json`, `ai2-headers.txt` | Timeout handler works cleanly, **but live review did not return within 45s**. See `RI-01`. |
| `AI-03` | `POST /api/ai/review-poetic` (`AI_REQUEST_TIMEOUT_MS=25000`) | Minimal Russian diagnostic prompt via `curl` on `PORT=3008` | Check whether timeout affects all Gemini routes | **`HTTP 504 Gateway Timeout`** after `25.031s`; `{"error":"Превышено время ожидания ответа AI-сервиса (25 с)."}`; `KEY_LEAK_IN_BODY=false` | **FAIL** *(timeout)* | `.playwright-cli/ai3-body.json` | Confirms **all 3** live Gemini routes timed out in this environment (contrast with Patch 02 `HTTP 200`, `14.974s`). Also verifies `AI_REQUEST_TIMEOUT_MS` env override works at runtime! |
| `AI-04` | Secret leak check on AI responses | Automated check for `process.env.GEMINI_API_KEY` and `AIza...` | `false` across all responses | `KEY_LEAK_IN_BODY=false` on `AI-01`, `AI-02`, `AI-03` | **PASS** | Shell stdout | Zero credentials exposed. |

### 1.4 Security and Failure Handling

| Test ID | Check | Execution Method | Expected Result | Actual Result | Status | Evidence / Log Reference | Notes |
|---------|-------|------------------|-----------------|---------------|--------|--------------------------|-------|
| `SEC-01` | Malformed JSON body | `POST /api/ai/generate-lyrics` with `{bad-json` | `HTTP 400` clean JSON error | `HTTP=400`, `{"error":"Некорректный JSON в теле запроса."}` | **PASS** | Shell stdout | Zero stack trace. |
| `SEC-02` | Missing required field | `POST /api/ai/review-coherence` with `{}` | `HTTP 400` validation error | `HTTP=400`, `{"error":"Требуется строковое поле title."}` | **PASS** | Shell stdout | Input schema enforced before calling provider. |
| `SEC-03` | Oversized payload (`>512kb`) | `POST /api/ai/generate-lyrics` with `~560kb` JSON | `HTTP 413` payload too large | `HTTP=413`, `{"error":"Превышен допустимый размер запроса (максимум 512kb)."}` | **PASS** | Shell stdout | `512kb` limit verified live. |
| `SEC-04` | Rate limiting (`20 req/min/IP`) | Send sequential empty `{}` POSTs to `/api/ai/*` on fresh `PORT=3005` | 21st POST returns `HTTP 429` + `Retry-After` | Req 1 (`review-coherence`) + reqs 1..19 (`generate-lyrics`) = 20 allowed (`400`); 21st total request (`req=20` loop) returned `HTTP=429`, `Retry-After=60` | **PASS** | Shell stdout | In-memory rate limit verified live. |
| `SEC-05` | Audio endpoint behavior | `POST /api/audio/generate` | `HTTP 501`, `status: 'unavailable'`, `audioUrl: null` | `HTTP=501`, exact JSON payload with honest Russian notice | **PASS** | Shell stdout | Verified both via `curl` and browser button click (`BS-13`). |
| `SEC-06` | Client bundle free of secrets / SDK | `grep -rnE` across `dist/assets/` and `dist/index.html` | Zero matches | `CLIENT_BUNDLE_CLEAN` | **PASS** | Shell stdout | Verified on the same `dist/` served in Phase 6. |

---

## 2. Tests Reported in Earlier Phases (Not Re-Run in Phase 6)

- `bun install --frozen-lockfile`, `npm test` (13/13 unit tests), `npm run lint` (`tsc --noEmit`), and `npm run build` (`vite build`) — executed and passed in Phase 5 (see `12_RELEASE_CANDIDATE_CHECKLIST.md`).
- Original pre–Patch 01 audit ZIP import compatibility (5/5 old projects) — reported in `PATCH_02_REGRESSION_REPORT.md`.
- `POST /api/ai/review-poetic` live `HTTP 200` (`14.974s`) — reported in `PATCH_02_REGRESSION_REPORT.md` *(note: timed out at `25s` in Phase 6 `AI-03`)*.
- `GeminiAdapter` mock `TimeoutError` and malformed model JSON tests — reported in `PATCH_02_REGRESSION_REPORT.md`.
- `partial_corrupt` array (`1 пропущено`) and dangling-link `<input type="file">` import browser tests — reported in `PATCH_03_DATA_PRESERVATION_REPORT.md`.

---

## 3. Tests Not Executed

- Live Gemini `HTTP 200` success validation for `/api/ai/generate-lyrics` and `/api/ai/review-coherence` (attempts executed in Phase 6, all timed out — see `AI-01`–`AI-03`).
- `GEMINI_API_KEY` unset (`HTTP 503`) live test on production server (environment already had key configured; env was not altered per strict rules).
- Multi-replica / restart behavior of in-memory rate limiting.
- Independent owner-side runtime, build, and browser verification.
- Mobile viewport (`390×844`) re-check in Phase 6 (previously verified pre–Patch 01 in `AUDIT_README.md`).
