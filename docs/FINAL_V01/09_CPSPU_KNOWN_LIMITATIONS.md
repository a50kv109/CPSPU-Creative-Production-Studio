# 09. CPSPU Known Limitations and Technical Debt

Issues and limitations are categorized by priority (`Critical`, `High`, `Medium`, `Low`). None are hidden or claimed resolved in v0.1.

---

## Critical

*(None currently identified for local single-user v0.1 usage.)*

---

## High

1. **No audio generation or Suno integration:**
   - `AudioAdapter` is hardcoded to `status: 'unavailable'`, `provider: 'none'`. `POST /api/audio/generate` returns `HTTP 501`.
   - *Mitigation:* External Prompt Pack export provides structured text for manual use outside the app.
2. **Local browser storage only (no cloud persistence / accounts / sync):**
   - Projects live solely in `window.localStorage` of one browser/origin. Clearing site data permanently deletes projects unless exported as JSON.
   - Typical ~5 MB origin quota can be exhausted by many revisions; backup creation temporarily doubles storage consumption.
3. **No in-app recovery UI for locked/corrupt storage:**
   - Patch 03 preserves damaged JSON in both `cpspu_studio_projects_v01` and `cpspu_studio_projects_v01_backup` and blocks auto-overwrite, **but** there is no UI button to download the backup key, repair damaged entries, or explicitly unlock/reset storage after backing up.

---

## Medium

4. **External export packaging discrepancy (`bun.lock`):**
   - `bun.lock` (`67,709` bytes) exists in this workspace and `bun install --frozen-lockfile` succeeds here, yet the owner reported `bun.lock` was missing from an external export ZIP. Any GitHub handoff must verify `bun.lock` is actually included in the commit/archive.
5. **Missing root `README.md`:**
   - Only `AUDIT_README.md`, `PATCH_02_REGRESSION_REPORT.md`, `PATCH_03_DATA_PRESERVATION_REPORT.md`, and `docs/FINAL_V01/` exist. A concise GitHub-ready `README.md` has not yet been created.
6. **Direct return value of initial seed save in `src/App.tsx`:**
   - In the `useState` initializer (`initialLoad.status === 'empty'`), `repository.saveAll(seeds)` does not inspect its boolean return value at the call site. The mount `useEffect` does check `repository.getLastError()` as a fallback and shows a toast/banner, but handling the initial save directly inside a single path would be clearer and React StrictMode–safer.
7. **In-memory rate limiting & non-abortable AI timeout:**
   - `rateBuckets` in `server.ts` resets on restart and is not shared across multiple server instances.
   - `withTimeout` in `server/ai/geminiProvider.ts` uses `Promise.race` without passing an `AbortSignal` to `@google/genai`, so timed-out requests may continue in the background.
8. **Basic built-in poetry/prosody analysis:**
   - All language adapters (`ru`, `uk`, `en`, `other`) use `sourceStatus: 'built_in_rules'` (regex vowel syllable estimation + small cliché/calque word lists). No morphological dictionary, stress analyzer, or rhyme engine is connected (`Ukrainian-Poetry-Studio` was unavailable during Phase 0 research).
9. **No automated music analysis or audio DSP:**
   - `MusicStudio` is a structured authoring passport (`MUS-MCG` / `AAM-V3`) with no BPM/key detection, MIDI, score editor, or waveform inspection.
10. **Import replaces matching project ID without confirmation:**
    - `handleImportFile` in `src/App.tsx` silently overwrites an in-memory/stored project if the imported JSON shares the same `passport.id`.

---

## Low

11. **Shallow validation inside `artifact.payload` and select enums:**
    - `validateProjectBundle` verifies `payload`/`provenance` are plain objects, and checks key enums, but does not deeply validate per-type payload fields (`LyricSection`, `DramaturgySegment`, etc.) or `event_type` / `task_status` / `check_status` / `severity` enums.
12. **No fragment-ref integrity check for `CoherenceLink`:**
    - Missing `source_artifact_id`/`target_artifact_id` emit warnings, but nonexistent `source_fragment_ref` / `target_fragment_ref` (e.g., deleted `verse_3`) are not checked.
13. **Non-recursive `ChangeImpact`:**
    - `propagateChangeImpact` invalidates links directly referencing `changedArtifactId` (scoped by `fragment_ref`), without transitive graph traversal.
14. **Two non-blocking Vite build warnings:**
    - `vite.config.ts:22:40` uses `__dirname` (future `configLoader: 'native'` warning; can migrate to `import.meta.dirname`).
    - Main JS bundle is `637.16 kB` minified (`>500 kB` chunk warning; no code-splitting configured).
15. **No automated E2E / CI pipeline & no `NODE_ENV=production` runtime smoke test:**
    - Only unit tests (`src/core/core.test.ts`) are automated; browser tests were run interactively via `playwright-cli`.
    - Live Gemini verification covered `/api/ai/review-poetic` only; `/api/ai/generate-lyrics` and `/api/ai/review-coherence` were not executed live.
    - `public/CPSPU-Creative-Studio-v0.1-audit.zip` (pre-Patch-01 archive) still sits on disk (gitignored via `public/*.zip`).
16. **Deferred v0.2+ capabilities:**
    - Visual DAG canvas editor, image/video generation, autonomous agentic task planner, multi-user collaboration, hash-chain versioning/sync, and cloud database persistence.
