# 02. CPSPU Architecture

This document describes the **actual implemented architecture** of CPSPU Creative Studio v0.1 as present in the repository. Only existing files and runtime components are listed.

---

## 1. Component Architecture Diagram

```mermaid
flowchart TB
  subgraph Browser["Browser Client (React 19 + Vite SPA)"]
    App["src/App.tsx\nWorkbench Shell & State"]
    subgraph Views["UI Views & Modals (src/components/)"]
      Brief["BriefView.tsx"]
      Workflow["WorkflowView.tsx"]
      Literary["LiteraryStudio.tsx"]
      Music["MusicStudio.tsx\n+ MultimediaSection.tsx"]
      CCLView["CoherenceView.tsx"]
      Registry["RegistryView.tsx"]
      Modals["NewProjectModal.tsx\nExportModal.tsx\nui/Modal.tsx, ui/StatusText.tsx"]
    end
    subgraph Core["CPSPU Core (src/core/)"]
      Types["types.ts"]
      DAG["dag.ts"]
      Artifacts["artifacts.ts"]
      CCL["ccl.ts"]
      Prosody["prosody.ts"]
      Export["export.ts"]
      Storage["storage.ts\n(LocalStorageRepository)"]
      Fixtures["fixtures.ts"]
    end
    AIClient["src/services/aiClient.ts"]
    LS[("window.localStorage\ncpspu_studio_projects_v01\n_backup / active_project")]
  end

  subgraph Server["Node.js Server (Express 4)"]
    Express["server.ts\nRate limit, 512kb cap,\nvalidation, nosniff, timeout"]
    Adapter["server/ai/adapter.ts\nAIAdapter & AudioAdapter(unavailable)"]
    Gemini["server/ai/geminiProvider.ts\nGeminiAdapter (gemini-helium)"]
  end

  ExtGemini["Google Gemini API\n(ai.interactions.create, store: false)"]

  App --> Views
  App --> Core
  App --> Storage
  Storage <--> LS
  Literary --> Prosody
  Literary --> AIClient
  CCLView --> AIClient
  Music --> AIClient
  Modals --> Export
  AIClient -->|HTTP JSON /api/*| Express
  Express --> Adapter
  Adapter --> Gemini
  Gemini -->|process.env.GEMINI_API_KEY| ExtGemini
```

---

## 2. Main Data Flows

### 2.1 Local Editing & ChangeImpact Flow

```mermaid
sequenceDiagram
  participant User
  participant Literary as LiteraryStudio.tsx
  participant App as App.tsx
  participant Core as artifacts.ts / ccl.ts
  participant Repo as LocalStorageRepository

  User->>Literary: Edit section (e.g. verse_2) & save revision
  Literary->>App: onSaveLyricsRevision(payload, reason, changedRefs)
  App->>Core: createArtifactRevision(...) -> new v(n+1), previous kept/approved
  App->>Core: propagateChangeImpact(links, tasks, artifactId, changedRefs)
  Core-->>App: Only intersecting links & linked tasks -> needs_recheck
  App->>Core: appendEvent(...) -> ARTIFACT_VERSION_CREATED & CHANGE_IMPACT_PROPAGATED
  App->>Repo: saveAll(projects) (skipped if autoSaveBlocked === true)
```

### 2.2 AI Request Flow (Server-Side Proxy)

```mermaid
sequenceDiagram
  participant UI as Studio View
  participant Client as aiClient.ts
  participant Srv as server.ts
  participant Prov as GeminiAdapter
  participant API as Gemini API

  UI->>Client: requestPoeticReview / requestLyricsDraft / requestCoherenceReview
  Client->>Srv: POST /api/ai/* (JSON)
  Srv->>Srv: express.json(512kb) -> checkAiRateLimit(20/min/IP) -> strict field validation
  Srv->>Prov: typed request payload
  Prov->>API: ai.interactions.create(store: false, JSON schema, timeout 45s)
  API-->>Prov: structured JSON text
  Prov->>Prov: parseJsonResponse + minimal shape check
  Prov-->>Srv: typed response
  Srv-->>Client: HTTP 200 JSON (or sanitized 400/403/413/429/502/503/504)
```

---

## 3. Component Inventory

| Component | Path | Key Responsibility |
|-----------|------|--------------------|
| **CPSPU Core Types** | `src/core/types.ts` | Domain types, three status axes, Russian UI label maps. |
| **DAG Module** | `src/core/dag.ts` | `validateDag` (Kahn's algorithm), `buildDefaultTaskPlan`, `isTaskActionable`. |
| **Artifacts & EventLog** | `src/core/artifacts.ts` | `makeId`, `appendEvent`, `getLatestVersion`, `getLatestArtifactsByType`, `createArtifactRevision`, `setArtifactVersionStatus`. |
| **Creative Coherence Layer** | `src/core/ccl.ts` | `propagateChangeImpact`, `supersedeAnchor`, `validateCoherenceFinding`, `recordCoherenceFinding`. |
| **Prosody Adapter** | `src/core/prosody.ts` | Built-in rule adapters (`ru`, `uk`, `en`, `other`), `estimateSyllables`, `diffLyricsSections`. |
| **Export & Import Validator** | `src/core/export.ts` | `buildExportBundle`, `exportProjectJson`, `buildExternalPromptPack`, `exportProjectPromptPackText`, `exportProjectMarkdown`, `validateProjectBundle`, `validateAndParseImportJson`. |
| **Storage Layer** | `src/core/storage.ts` | `ProjectRepository`, `LocalStorageRepository` (four-state loading, backup verification, auto-save lock). |
| **Seed Fixtures** | `src/core/fixtures.ts` | `createSeedProjects()` returning 5 bundled `CPSPUProjectBundle` instances. |
| **Client AI Service** | `src/services/aiClient.ts` | Typed `fetch` wrapper for `/api/ai/*` and `/api/audio/generate`. Does not import `@google/genai`. |
| **Express Server** | `server.ts` | Mounts `/api/*` routes, security headers, body cap, rate limiter, error sanitizer, and Vite dev middleware (or static `dist/` in production). Listens on port `3000`. |
| **AI Adapter Contract** | `server/ai/adapter.ts` | Provider-agnostic `AIAdapter` interface and `getUnavailableAudioStatus()`. |
| **Gemini Provider** | `server/ai/geminiProvider.ts` | `GeminiAdapter` using `@google/genai` `ai.interactions.create`, model `gemini-helium`, `store: false`, `User-Agent: 'aistudio-build'`, timeout wrapper, JSON Schema responses. |
| **Workbench Shell** | `src/App.tsx` | Single-shot storage initialization, project switcher, view navigation, import/export triggers, toast and persistent storage warning banner. |
| **BriefView** | `src/components/BriefView.tsx` | Edits `ProjectPassport` and `CreativeBrief`. |
| **WorkflowView** | `src/components/WorkflowView.tsx` | Displays and updates `TaskPlan` DAG nodes and statuses. |
| **LiteraryStudio** | `src/components/LiteraryStudio.tsx` | Lyric section editor, syllable counts, diffing, immutable revision creation, rule-based + optional AI `Poetic Integrity Review`. |
| **MusicStudio** | `src/components/MusicStudio.tsx` | Music passport (`MUS-MCG`), dramaturgy segments, vocal profile (`AAM-V3`), honest audio unavailability panel. |
| **MultimediaSection** | `src/components/MultimediaSection.tsx` | `CharacterPassport` and `VisualPassport` editors rendered for multimedia projects. |
| **CoherenceView** | `src/components/CoherenceView.tsx` | Anchor list/superseding, link management, findings & `intentional_tension`, optional AI coherence review. |
| **RegistryView** | `src/components/RegistryView.tsx` | Immutable artifact version browser, JSON/`ArtifactProvenance` inspector, status changes, append-only `EventLog`. |
| **Modals & Primitives** | `src/components/NewProjectModal.tsx`, `ExportModal.tsx`, `ui/Modal.tsx`, `ui/StatusText.tsx` | Project creation wizard (`A–F`), export dialog (`Prompt Pack` / `Markdown` / `JSON`), accessible dialogs without `window.alert`/`confirm`. |

---

## 4. Notable Runtime Topology Details

- **Single-process dev/prod server:** `npm run dev` and `npm run start` both execute `tsx server.ts` on `0.0.0.0:3000`. In non-production mode, Express mounts `vite.middlewares` (`appType: 'spa'`). In production mode (`NODE_ENV=production`), Express serves static files from `dist/` and falls back to `dist/index.html` for non-`/api/*` routes.
- **No external database:** All project persistence is local to the browser via `LocalStorageRepository`.
- **No server-side project state:** Express routes are stateless except for the in-memory per-IP rate-limit bucket map (`rateBuckets`, capped at `5,000` keys).
