# 01. CPSPU System Overview

**Product:** CPSPU Creative Studio  
**Version:** `0.1.0` (MVP, post–Stabilization Patch 01, Regression Patch 02, and Data Preservation Patch 03)  
**Runtime Stack:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Express 4, `@google/genai` (server-side only)  
**Primary Interface Language:** Russian (with built-in multilingual prosody adapters for `ru`, `uk`, `en`, and `other`)

---

## 1. Purpose

CPSPU Creative Studio is a structured creative workbench for authoring musical, lyrical, and multimedia works with optional AI assistance. It is designed to preserve **authorial intent**, **immutable revision history**, and **cross-component coherence** across lyrics, music direction, vocal profiles, character notes, and visual concepts.

It is explicitly **not** a Suno clone and does **not** claim direct integration with external audio generators (such as Suno API). When audio generation is needed, the studio prepares a structured, honest **External Prompt Pack** for manual use outside the app.

---

## 2. Problems Solved in v0.1

1. **Fragmented creative iteration:** Keeps passport, brief, task DAG, lyrics sections, musical dramaturgy, vocal direction, coherence anchors/links, findings, and event log in one typed `CPSPUProjectBundle`.
2. **Destructive editing & lost drafts:** Replaces overwrite-based editing with immutable versioned artifacts (`v1 → v2 → ...`) and explicit provenance records (`ArtifactProvenance`).
3. **Hidden cross-component drift:** Tracks links between artifacts and fragments (`CoherenceLink`) so editing one section (e.g., `verse_2`) marks only affected links and tasks as `needs_recheck` (`ChangeImpact`).
4. **False precision / opaque scoring:** Rejects composite numeric quality scores ("TDI" or percentage ratings) in favor of qualitative review notes and explicit `intentional_tension` rationales.
5. **Silent data loss in browser storage:** Protects user data against corrupted `localStorage` payloads via four-state loading (`empty`, `ok`, `partial_corrupt`, `corrupt`), automatic backup (`cpspu_studio_projects_v01_backup`), and blocked auto-overwrite.
6. **Dishonest AI/audio capability claims:** Clearly separates server-side Gemini text capabilities from unavailable audio synthesis (`HTTP 501`, `AudioCapabilityStatus: 'unavailable'`).

---

## 3. Core Design Principles

- **Three Decoupled Status Axes:** `ProjectStatus` (entire work), `TaskStatus` (workflow step), and `ArtifactStatus` (version lifecycle) are strictly separated and never conflated.
- **Immutability Over Deletion:** Older artifact versions and superseded `CoherenceAnchor` entries are preserved rather than deleted.
- **Human-Guided Coherence:** Intentional artistic contrasts (`intentional_tension`) are valid when justified by a non-empty `tension_rationale`.
- **Server-Side Secret Isolation:** `GEMINI_API_KEY` stays strictly in `process.env` on the Express backend and never enters the Vite client bundle.
- **Local-First Honesty:** Data is persisted in the current browser's `localStorage` with no cloud sync or accounts in v0.1.
- **Graceful Degradation:** All manual editing, versioning, DAG tracking, CCL workflows, prosody checks, and JSON/Markdown/Prompt Pack exports operate without an API key.

---

## 4. Architectural Layers

| Layer | Directory / Files | Responsibility |
|-------|-------------------|----------------|
| **CPSPU Core** | `src/core/` | Pure deterministic TypeScript models, DAG validation, artifact versioning, CCL propagation, prosody rules, export/import validation, and `LocalStorageRepository`. Zero React or AI SDK dependencies. |
| **Domain Modules** | `src/components/LiteraryStudio.tsx`, `MusicStudio.tsx`, `MultimediaSection.tsx` | Section-based lyrics editor with prosody/review, musical passport (`MUS-MCG`) & dramaturgy + vocal profile (`AAM-V3`), and basic character/visual passports. |
| **Creative Coherence Layer (CCL)** | `src/core/ccl.ts`, `src/components/CoherenceView.tsx` | Active/superseded anchors, fragment-scoped links, localized `ChangeImpact`, qualitative findings, and `intentional_tension` enforcement. |
| **Server & AI Adapter** | `server.ts`, `server/ai/adapter.ts`, `server/ai/geminiProvider.ts`, `src/services/aiClient.ts` | Express API proxy with validation, body size limit (`512kb`), rate limiting (`20 req/min`), timeout (`45s`), error sanitization, `GeminiAdapter` (`gemini-helium`), and honest `AudioAdapter` (`unavailable`). |
| **Workbench UI** | `src/App.tsx`, `src/components/*` | Six-view React 19 + Tailwind CSS v4 shell (`Creative Brief`, `Creative Workflow`, `Literary Studio`, `Music Studio`, `Coherence Layer`, `Registry & Review`). |

---

## 5. Primary User Scenarios (`WorkType`)

All six scenarios build an adaptive acyclic `TaskPlan` via `buildDefaultTaskPlan(workType)`:

- **`song_new` (A):** New song from brief through lyrics, poetic review, music passport, vocal profile, CCL review, and export.
- **`poem_to_song` (B):** Adapting an existing poem (lyrics task defaults to `human`/`manual`).
- **`music_for_lyrics` (C):** Designing music around finalized lyrics (lyrics anchored as `human`/`manual`).
- **`partial_revision` (D):** Targeted revision of an existing work with localized `ChangeImpact`.
- **`instrumental` (E):** Instrumental cue — `task_lyrics`, `task_poetic_review`, and `task_vocal` are automatically marked `not_applicable`.
- **`multimedia` (F):** Enables `task_multimedia` alongside `CharacterPassport` and `VisualPassport` sections.

Five seed creative projects are bundled in `src/core/fixtures.ts`:
1. `proj_cpspu_001` — «Свет в иллюминаторе» (`song_new`, `ru`)
2. `proj_cpspu_002` — «Млечный путь» (`poem_to_song`, `ru`)
3. `proj_flowers_uk` — «Де квіти співають» (`song_new`, `uk`)
4. `proj_biostation` — «Бабусина біостанція» (`partial_revision`, `uk`)
5. `proj_stars_family` — «Через звёзды — к тебе» (`multimedia`, `ru`)

---

## 6. Boundaries of v0.1

### Implemented
- Local project CRUD, import/export (`JSON`, `Markdown`, `External Prompt Pack`), and 5 seed projects.
- Adaptive DAG validation and `TaskStatus` tracking.
- Immutable artifact versioning with `ArtifactProvenance` and append-only `EventLog`.
- Fragment-scoped `ChangeImpact`, anchor superseding, `CoherenceLink` referential integrity warnings, and `intentional_tension` validation.
- Built-in rule-based prosody checks (`ru`, `uk`, `en`, `other`).
- Hardened Express server with optional Gemini text generation/review (`gemini-helium`).
- Data preservation on `localStorage` corruption with backup and blocked auto-overwrite.

### Explicitly Not Implemented in v0.1
- Direct audio synthesis (no Suno API, no connected `AudioAdapter`).
- Cloud persistence, user accounts, authentication, or cross-device sync.
- External dictionary-based Ukrainian/Russian stress & rhyme analyzers (e.g., `Ukrainian-Poetry-Studio` was not publicly available during Phase 0 research).
- DSP audio analysis, sheet music editor, image/video generation, autonomous agentic planner, and hash-chain synchronization.
