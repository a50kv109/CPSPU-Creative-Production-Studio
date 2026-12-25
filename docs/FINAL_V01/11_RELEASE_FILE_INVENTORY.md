# 11. Release File Inventory (CPSPU Creative Studio v0.1)

This inventory records the actual files present in the current workspace (inspected during Phase 5) and classifies them for a clean, reproducible public Release Candidate handoff.

---

## 1. Essential Frontend & Core Source Files

| Path | Size (bytes) | Purpose | Include in Public Release? |
|------|--------------|---------|----------------------------|
| `index.html` | `1,469` | HTML entry point and metadata | Yes |
| `src/main.tsx` | `159` | React entry point | Yes |
| `src/index.css` | `1,145` | Tailwind CSS v4 global stylesheet | Yes |
| `src/App.tsx` | `39,268` | Main six-view workbench shell & storage wiring | Yes |
| `src/services/aiClient.ts` | `3,387` | Browser `fetch` client for `/api/*` | Yes |
| `src/core/types.ts` | `10,554` | CPSPU & CCL TypeScript models | Yes |
| `src/core/dag.ts` | `8,465` | `validateDag`, `buildDefaultTaskPlan`, `isTaskActionable` | Yes |
| `src/core/artifacts.ts` | `4,199` | Immutable artifact versioning & status transitions | Yes |
| `src/core/ccl.ts` | `4,980` | Anchors, links, `ChangeImpact`, `intentional_tension` | Yes |
| `src/core/prosody.ts` | `8,424` | Built-in `ru`/`uk`/`en`/`other` prosody rules & diff | Yes |
| `src/core/export.ts` | `20,660` | JSON/Markdown/Prompt Pack export & bundle validation | Yes |
| `src/core/storage.ts` | `9,170` | `LocalStorageRepository` with backup & overwrite lock | Yes |
| `src/core/fixtures.ts` | `44,436` | Five bundled seed creative projects | Yes |
| `src/components/BriefView.tsx` | `17,372` | Creative Brief editor view | Yes |
| `src/components/WorkflowView.tsx` | `8,402` | Task DAG workflow view | Yes |
| `src/components/LiteraryStudio.tsx` | `24,340` | Lyrics editor, prosody & poetic review view | Yes |
| `src/components/MusicStudio.tsx` | `20,824` | Music passport, dramaturgy, vocal & audio status view | Yes |
| `src/components/MultimediaSection.tsx` | `6,907` | Character & visual passports (`multimedia`) | Yes |
| `src/components/CoherenceView.tsx` | `27,650` | CCL anchors, links, findings & tension rationale view | Yes |
| `src/components/RegistryView.tsx` | `10,286` | Artifact version registry & event log view | Yes |
| `src/components/ExportModal.tsx` | `4,846` | JSON / Markdown / Prompt Pack export modal | Yes |
| `src/components/NewProjectModal.tsx` | `6,025` | New project creation modal | Yes |
| `src/components/ui/Modal.tsx` | `1,655` | Reusable modal primitive | Yes |
| `src/components/ui/StatusText.tsx` | `2,257` | Decoupled status label display | Yes |

---

## 2. Server Files

| Path | Size (bytes) | Purpose | Include in Public Release? |
|------|--------------|---------|----------------------------|
| `server.ts` | `14,320` | Express server, API hardening, rate limit, Vite/static serving | Yes |
| `server/ai/adapter.ts` | `2,964` | `AIAdapter` contract & `getUnavailableAudioStatus()` | Yes |
| `server/ai/geminiProvider.ts` | `11,269` | `GeminiAdapter` (`gemini-helium`, timeout, JSON Schema) | Yes |

---

## 3. Configuration Files & Environment Example

| Path | Size (bytes) | Purpose | Include in Public Release? |
|------|--------------|---------|----------------------------|
| `package.json` | `920` | Scripts & dependency declarations *(still named `react-example`, version `0.0.0`)* | Yes |
| `tsconfig.json` | `561` | TypeScript compiler configuration | Yes |
| `vite.config.ts` | `1,776` | Vite 8 + React + Tailwind v4 configuration | Yes |
| `.env.example` | `445` | Environment template (`GEMINI_API_KEY`, `APP_URL` — placeholders only) | Yes |
| `.gitignore` | `150` | Git exclusion rules | Yes |
| `metadata.json` | `434` | AI Studio app metadata (`CPSPU Creative Studio`, capabilities) | Optional *(keep for AI Studio compatibility; note `.gitignore` ignores `*.metadata.json`, not `metadata.json`)* |

---

## 4. Tests

| Path | Size (bytes) | Purpose | Include in Public Release? |
|------|--------------|---------|----------------------------|
| `src/core/core.test.ts` | `18,234` | 13 unit tests run via `npm test` (`tsx --test`) | Yes |

*(No automated E2E/Playwright test files are present in the repository.)*

---

## 5. Lockfile Verification (`bun.lock`)

| Check | Actual Verified Result |
|-------|------------------------|
| Exists in current working directory? | **YES** — `/bun.lock` |
| Exact filename and size | `bun.lock` — **`67,709` bytes** (timestamp `Dec 25 16:48`) |
| Ignored by `.gitignore`? | **NO** — `.gitignore` does not list `bun.lock` or `*.lock` |
| Git-tracked status (`git ls-files`) | **NOT APPLICABLE / CANNOT VERIFY** — no `.git` directory exists in this workspace (`NO_GIT_REPO`) |
| Present in local `public/CPSPU-Creative-Studio-v0.1-audit.zip`? | **YES** — read-only `unzip -l` confirmed `bun.lock` (`67,709` bytes) inside that **pre–Patch 01** local archive (`164,142` bytes) |
| Present in the owner's external export ZIP? | **NOT VERIFIED** — that external archive was not inspected here; owner previously reported `bun.lock` was missing from it |
| Reproducible install check (`bun install --frozen-lockfile`) | **PASS** — `bun install v1.4.5`, `Checked 175 installs across 289 packages (no changes) [16.00ms]` |

> **Action for handoff:** Whenever exporting or pushing to GitHub, explicitly verify that `bun.lock` (`67,709` bytes) is included in the resulting repository/archive. No `package-lock.json` or `yarn.lock` exists in this workspace.

---

## 6. Documentation

| Path | Purpose | Include in Public Release? |
|------|---------|----------------------------|
| `README.md` | Root quickstart & release overview *(created in Phase 5)* | Yes |
| `docs/FINAL_V01/01_CPSPU_SYSTEM_OVERVIEW.md` | System overview & v0.1 boundaries | Yes |
| `docs/FINAL_V01/02_CPSPU_ARCHITECTURE.md` | Architecture & Mermaid diagrams | Yes |
| `docs/FINAL_V01/03_CPSPU_DATA_MODEL.md` | Actual TypeScript data models | Yes |
| `docs/FINAL_V01/04_CPSPU_CORE_AND_CCL.md` | Core logic, DAG, versioning, CCL, prosody | Yes |
| `docs/FINAL_V01/05_CPSPU_STORAGE_AND_RECOVERY.md` | `LocalStorageRepository` & recovery behavior | Yes |
| `docs/FINAL_V01/06_CPSPU_AI_INTEGRATION.md` | Server proxy, `GeminiAdapter`, `AudioAdapter` status | Yes |
| `docs/FINAL_V01/07_CPSPU_EXPORT_AND_IMPORT.md` | Export formats & import validation | Yes |
| `docs/FINAL_V01/08_CPSPU_TEST_REPORT.md` | Consolidated Phase 4 test report | Yes |
| `docs/FINAL_V01/09_CPSPU_KNOWN_LIMITATIONS.md` | Prioritized limitations & technical debt | Yes |
| `docs/FINAL_V01/10_CPSPU_RELEASE_READINESS.md` | Phase 4 readiness assessment | Yes |
| `docs/FINAL_V01/11_RELEASE_FILE_INVENTORY.md` | This release inventory *(Phase 5)* | Yes |
| `docs/FINAL_V01/12_RELEASE_CANDIDATE_CHECKLIST.md` | RC checklist *(Phase 5)* | Yes |
| `docs/FINAL_V01/13_RELEASE_CANDIDATE_REPORT.md` | RC final report *(Phase 5)* | Yes |
| `FINAL_V01_SUMMARY_RU.md` | Phase 4 Russian summary | Yes |
| `FINAL_V01_RC_SUMMARY_RU.md` | Phase 5 Russian RC summary | Yes |
| `AUDIT_README.md` | Pre–Patch 01 / Patch 01 audit README (historical) | Yes *(historical context)* |
| `PATCH_02_REGRESSION_REPORT.md` | Patch 02 regression verification report | Yes *(historical context)* |
| `PATCH_03_DATA_PRESERVATION_REPORT.md` | Patch 03 data preservation report | Yes *(historical context)* |

---

## 7. Files Required for a Reproducible Installation & Run

Minimum required set:
- `package.json`, `bun.lock`
- `tsconfig.json`, `vite.config.ts`, `index.html`, `.env.example`
- `src/` (all 24 files listed in Sections 1 & 4)
- `server.ts`, `server/ai/adapter.ts`, `server/ai/geminiProvider.ts`

---

## 8. Files That MUST NOT Be Included in a Public Release

| Path / Pattern | Present in Workspace? | Ignored by `.gitignore`? | Reason to Exclude |
|----------------|-----------------------|--------------------------|-------------------|
| `node_modules/` | Yes | Yes | Installed dependencies (large, platform-specific) |
| `dist/` | Yes (generated by `vite build`) | Yes | Generated production build artifact |
| `.env`, `.env.local`, `.env.*` *(except `.env.example`)* | Not present in root listing | Yes (`.env*`, `!.env.example`) | Potential secrets / real API keys |
| `.aistudio/` | Yes | Yes | Internal platform artifacts & session files |
| `.playwright-cli/` | Yes | Yes | Temporary browser test traces & screenshots |
| `.tempmediaStorage/` | Not seen in root listing | Yes | Temporary media cache |
| `public/CPSPU-Creative-Studio-v0.1-audit.zip` (`164,142` bytes) | Yes | Yes (`public/*.zip`) | Outdated pre–Patch 01 snapshot archive |
| `*.log`, `.DS_Store`, `coverage/`, `build/` | Not present | Yes | Logs, OS junk, coverage/build outputs |
| `*.metadata.json` | Not present *(only root `metadata.json`)* | Yes | Auxiliary metadata files |
