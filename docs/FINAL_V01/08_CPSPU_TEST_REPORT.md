# 08. CPSPU Test Report (Consolidated)

This report strictly separates:
1. **Checks executed directly in Phase 4** (this run, without modifying source code).
2. **Checks confirmed only by prior patch reports** (Patch 01, Patch 02, Patch 03 — **not** re-run in Phase 4).
3. **Checks not run** in either Phase 4 or prior automated verification.

---

## 1. Checks Executed Directly in Phase 4 (Current Run)

| Check | Command | Result | Actual Output |
|-------|---------|--------|---------------|
| Dependency reproducibility (`bun.lock`) | `bun install --frozen-lockfile` | **PASS** | `bun install v1.4.5`, `Checked 175 installs across 289 packages (no changes) [14.00ms]`. Workspace `bun.lock` size: `67,709` bytes. |
| Full unit test suite (13 tests) | `npm test` (`tsx --test src/core/core.test.ts`) | **PASS** | `tests 13, pass 13, fail 0, cancelled 0, skipped 0, todo 0, duration_ms 481.05546`. |
| TypeScript type check | `npm run lint` (`tsc --noEmit`) | **PASS** | Exit code `0`, no errors. |
| Production frontend build | `npm run build` (`vite build`) | **PASS** *(2 warnings)* | `✓ built in 507ms` (`dist/index.html` `1.56 kB`, `index-DWRYtFTQ.css` `23.81 kB`, `index-Cr18GndM.js` `637.16 kB`). Non-blocking warnings: `__dirname` in `vite.config.ts:22:40` and chunk `>500 kB`. |
| Client bundle secret / SDK scan | `grep -rnE 'GEMINI_API_KEY\|AIza[0-9A-Za-z_-]{10,}\|@google/genai\|process\.env' dist/assets/ dist/index.html` | **PASS** | `CLIENT_BUNDLE_CLEAN` (zero matches). |

### Breakdown of the 13 Passing Unit Tests in `src/core/core.test.ts`

- **Original MVP v0.1 tests (1–8):**
  1. DAG validation accepts adaptive plans and rejects cycles — **PASS**
  2. Scenario E (`instrumental`) marks lyrics and vocal steps `not_applicable` — **PASS**
  3. Immutable artifact versioning preserves previous `keep`/`approved` versions — **PASS**
  4. `ChangeImpact` marks ONLY links referencing edited `verse_2` (TC-03) — **PASS**
  5. Anchor superseding retains history and marks previous anchor `superseded` — **PASS**
  6. `intentional_tension` strictly requires `tension_rationale` — **PASS**
  7. Ukrainian and Russian prosody adapters stay honest about `built_in_rules` — **PASS**
  8. Export/Import JSON round-trip and honest Prompt Pack notice (TC-07 / TC-08) — **PASS**
- **Stabilization Patch 01 tests (9–11):**
  9. All 5 seed projects pass strict `validateProjectBundle` — **PASS**
  10. Import validation rejects wrong `format_version`, malformed `schema_version`, `version: 0`, and `null` array items — **PASS**
  11. `LocalStorageRepository` safely handles corrupt JSON, non-array JSON, mixed valid/invalid entries, and write errors — **PASS**
- **Data Preservation Patch 03 tests (12–13):**
  12. Three-state/four-state storage (`empty` / `ok` / `partial_corrupt` / `corrupt`), backup preservation in `cpspu_studio_projects_v01_backup`, backup write failure lock, blocked auto-save, and sticky error on repeated `loadAll()`/`loadWithStatus()` — **PASS**
  13. `CoherenceLink` referential integrity emits warnings without blocking import or losing project data — **PASS**

---

## 2. Checks Confirmed Only by Previous Reports (Not Re-Run in Phase 4)

| Check | Source Report | Previous Result | Notes |
|-------|---------------|-----------------|-------|
| Original audit ZIP export compatibility (5/5 old projects → current validator) | `PATCH_02_REGRESSION_REPORT.md` | **PASS** (prior run) | Verified prior to Patch 03; Patch 03 added only non-blocking `warnings`. |
| Extended lifecycle chain `v1:superseded → v2:approved → v3:draft → v3:approved (v2:keep)` | `PATCH_02_REGRESSION_REPORT.md` | **PASS** (prior run) | Artifact code unchanged since Patch 02. |
| Express hardening HTTP checks (`413`, `400`, `404`, `501`, `200`, `nosniff`, no `x-powered-by`) | `PATCH_02_REGRESSION_REPORT.md` | **PASS** (prior run) | `server.ts` unchanged since Patch 01. |
| Express rate limiter (`429` + `Retry-After: 60` on 21st POST) | `PATCH_02_REGRESSION_REPORT.md` | **PASS** (prior run) | Tested with empty `{}` payloads (no Gemini quota spent). |
| `GeminiAdapter` mock timeout (`5002 ms`, `TimeoutError`) & malformed JSON response handling | `PATCH_02_REGRESSION_REPORT.md` | **PASS** (prior run) | `server/ai/geminiProvider.ts` unchanged since Patch 01. |
| `GeminiAdapter` missing `GEMINI_API_KEY` behavior (`isAvailable() === false`) | `PATCH_02_REGRESSION_REPORT.md` | **PASS** (prior run) | Clean error message, no leak. |
| Live Gemini smoke call (`POST /api/ai/review-poetic`, `gemini-helium`) | `PATCH_02_REGRESSION_REPORT.md` | **PASS** (prior run) | `HTTP 200`, `14974 ms`, all 5 schema fields present. |
| Browser verification of all 6 studio views & Export modal (`1440×900`) | `PATCH_02_REGRESSION_REPORT.md` | **PASS** (prior run) | `0` console errors. |
| Browser verification of Patch 03 (`empty`, `ok`, `corrupt`, non-array, `partial_corrupt`, backup match, honest toast, `role="alert"` banner visual check, UI import of `dangling-link.json`) | `PATCH_03_DATA_PRESERVATION_REPORT.md` | **PASS** (prior run) | `0` console errors. Screenshot inspected during Patch 03. |
| Pre-Patch-01 live TC-03 (`verse_2` edit → `v2`, `needs_recheck` only on `lnk_light_v2_music`) & mobile `390×844` | `AUDIT_README.md` | **PASS** (earlier run) | Not repeated after Patch 03. |

---

## 3. Checks Not Run (Honest Gaps)

| Check | Result | Reason |
|-------|--------|--------|
| Live Gemini calls for `/api/ai/generate-lyrics` and `/api/ai/review-coherence` | **NOT RUN** | Avoided spending external API quota; only `/api/ai/review-poetic` was executed live in Patch 02. |
| Live `POST /api/audio/generate` UI button click in browser | **NOT RUN** | Verified directly via HTTP (`501 unavailable`) in Patch 02. |
| Independent owner-side execution of tests / build / browser checks | **NOT RUN** | Noted in owner review of Patch 03. |
| Re-verification of external export ZIP containing `bun.lock` | **NOT RUN** | Owner reported `bun.lock` was missing from an external export ZIP even though `bun.lock` (`67,709` bytes) is present in this workspace. |
| Automated end-to-end Playwright test suite in repo | **NOT RUN / NOT PRESENT** | Only unit tests (`src/core/core.test.ts`) exist in the repository; browser verification was interactive via `playwright-cli`. |
| Production server smoke test (`NODE_ENV=production npm run start`) | **NOT RUN** | Dev server (`tsx server.ts`) was verified; `NODE_ENV=production` static serving path was reviewed in code only. |
