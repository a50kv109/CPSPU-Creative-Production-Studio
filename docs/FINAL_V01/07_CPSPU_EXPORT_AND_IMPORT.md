# 07. CPSPU Export and Import

Export formatting, Prompt Pack assembly, and import/load validation all live in `src/core/export.ts` with UI integration in `src/components/ExportModal.tsx` and `src/App.tsx`.

---

## 1. Export Formats

### 1.1 Project JSON (`CPSPUProjectBundle`)
- Built via `buildExportBundle()` and formatted via `exportProjectJson()` (`JSON.stringify(bundle, null, 2)`).
- Envelope fields:
  - `format: 'cpspu-project'`
  - `format_version: '0.1.0'`
  - `exported_at`: ISO timestamp
- Contains full project state: `passport`, `brief`, `tasks`, `artifacts` (all immutable versions), `anchors` (active and superseded), `links`, `findings`, and `events`.

### 1.2 Markdown Dossier (`exportProjectMarkdown`)
Produces a human-readable dossier containing:
- Project title, `work_type`, `language`, `project_status`, `artistic_goal`, `audience`.
- Creative brief (`scene`, `emotional_center`, `narrative_perspective`, `exclusions`).
- `TaskPlan` DAG status list.
- Latest versions of `lyrics`, `music_passport`, `vocal_profile` (omitted for `instrumental`), `character_passport`, and `visual_passport`.
- CCL summary (active anchor count, link count, `needs_recheck` count, findings including `intentional_tension` rationales).
- External Prompt Pack notice and style prompt summary.

### 1.3 External Prompt Pack (`buildExternalPromptPack` / `exportProjectPromptPackText`)
Prepares structured text blocks for manual use in an external audio generator:
- `[STYLE & INSTRUMENTATION PROMPT]`: joins `genre_blend`, `tempo_bpm_range`, `time_signature`, `key_or_mode`, `density_profile`, `tension_curve`, `instrumentation`, and `dramaturgy_segments`.
- `[VOCAL CHARACTER DIRECTION]`: profile details (or explicit instrumental note when `work_type === 'instrumental'`).
- `[LYRICS WITH SECTION MARKERS]`: `[label] (section_id)` blocks (or `[Instrumental]` for `instrumental`).
- `[CONSTRAINTS & EXCLUSIONS]`: deduplicated union of brief, music, and vocal exclusions.
- `[ВАЖНО]` (`honest_audio_notice`): explicitly states that direct Suno integration is **not** implemented in v0.1 and no audio file has been generated.

---

## 2. Import Validation (`validateProjectBundle` & `validateAndParseImportJson`)

`validateAndParseImportJson(rawJson)` parses JSON safely (returning syntax errors cleanly without throwing) and delegates to `validateProjectBundle(parsed)`. Both JSON file imports and `LocalStorageRepository.loadWithStatus()` share this single validator.

### Hard Errors (`valid: false` — import rejected)
- Root is not a plain object (`null`, array, or primitive).
- `format !== 'cpspu-project'`.
- `format_version` missing or not `'0.1.0'`.
- `exported_at` present but empty/non-string.
- `passport`: missing/empty `id` or `title`; `schema_version !== '0.1'`; invalid `work_type`, `language`, or `project_status`; non-string `artistic_goal`/`audience`; non-array `constraints`/`done_criteria`.
- `brief`: non-string `scene`, `emotional_center`, or `narrative_perspective`; non-array `exclusions`/`style_options`.
- `tasks`: non-array, non-object/`null` element, missing `task_id` or `depends_on`, duplicate `task_id`, missing dependency, self-dependency, or DAG cycle (`validateDag`).
- `artifacts`: non-array, non-object/`null` element, missing `artifact_id`, `version` not a positive integer (`>= 1`), invalid `artifact_type` or `status`, non-string `title`, non-object `payload` or `provenance`, or duplicate `artifact_id@vN`.
- `anchors`: non-array, non-object/`null` element, missing `anchor_id`, invalid `version`, non-string `title`/`statement`, or `status` outside `'active' | 'superseded'`.
- `links`: non-array, non-object/`null` element, or missing `link_id` / `source_artifact_id` / `target_artifact_id`.
- `findings`: non-array, non-object/`null` element, missing `finding_id` / non-string `message`, or `intentional_tension: true` with empty/whitespace `tension_rationale`.
- `events`: non-array, non-object/`null` element, or missing `event_id` / `timestamp` / `event_type`.

### Non-Blocking Warnings (`valid: true`, `warnings: [...]`)
- For each structurally valid `CoherenceLink`, checks whether `source_artifact_id` and `target_artifact_id` exist in the set of `artifact_id` values in `bundle.artifacts`.
- Missing references emit descriptive Russian warnings **without rejecting the project or removing the link**.
- `App.tsx` surfaces the warning count and first message via an error-styled toast on import (and in the alert banner if encountered when loading from `localStorage`).

---

## 3. Versioning, Compatibility & Known Limitations

- **Single supported format version:** Only `format_version: '0.1.0'` and `passport.schema_version: '0.1'` are accepted. There is no migration framework for hypothetical future schemas.
- **Backward compatibility verified:** During Patch 02, all 5 projects exported by the original pre–Patch 01 audit archive (`public/CPSPU-Creative-Studio-v0.1-audit.zip`) passed `validateAndParseImportJson` and `validateProjectBundle` with `valid=true`.
- **Replace-on-matching-ID behavior:** Importing a project whose `passport.id` matches an existing project replaces the existing entry in React state (`App.tsx` `handleImportFile`) without a confirmation modal or automatic merge.
- **No deep payload schema check:** Internal fields of `artifact.payload` (e.g., individual `LyricSection` keys) are not validated beyond confirming `payload` is a non-null plain object.
- **No fragment-ref integrity check:** `CoherenceLink.source_fragment_ref` / `target_fragment_ref` are not verified against actual `section_id` values.
