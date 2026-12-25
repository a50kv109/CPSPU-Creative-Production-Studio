# 03. CPSPU Data Model

All structures below are defined in `src/core/types.ts` and validated at import/load time in `src/core/export.ts` (`validateProjectBundle`).

---

## 1. Root Container: `CPSPUProjectBundle`

| Field | Type | Required | Validation (`validateProjectBundle`) |
|-------|------|----------|--------------------------------------|
| `format` | `'cpspu-project'` | Yes | Must strictly equal `'cpspu-project'`. |
| `format_version` | `'0.1.0'` | Yes | Must be in `SUPPORTED_FORMAT_VERSIONS` (`'0.1.0'`). |
| `exported_at` | `string` (ISO date) | Yes (in TS) | If defined, must be a non-empty string. |
| `passport` | `ProjectPassport` | Yes | Validated object (see §2). |
| `brief` | `CreativeBrief` | Yes | Validated object (see §3). |
| `tasks` | `TaskNode[]` | Yes | Array of valid task objects + DAG acyclicity & dependency check. |
| `artifacts` | `ArtifactVersion[]` | Yes | Array of valid immutable versions + unique `artifact_id@vN`. |
| `anchors` | `CoherenceAnchor[]` | Yes | Array of valid anchor objects. |
| `links` | `CoherenceLink[]` | Yes | Array of valid link objects; missing artifact IDs produce **warnings** (not hard errors). |
| `findings` | `CoherenceFinding[]` | Yes | Array of valid findings; `intentional_tension: true` requires non-empty `tension_rationale`. |
| `events` | `EventLogEntry[]` | Yes | Array of valid event entries. |

---

## 2. `ProjectPassport`

Identity, scope, and global lifecycle of a creative work.

| Field | Type | Required | Validation / Notes |
|-------|------|----------|--------------------|
| `id` | `string` | Yes | Non-empty string. |
| `schema_version` | `'0.1'` | Yes | Must equal `'0.1'`. |
| `title` | `string` | Yes | Non-empty string. |
| `subtitle` | `string` | No | Optional display subtitle. |
| `language` | `LanguageCode` | Yes | `'ru' \| 'uk' \| 'en' \| 'other'`. |
| `work_type` | `WorkType` | Yes | `'song_new' \| 'poem_to_song' \| 'music_for_lyrics' \| 'partial_revision' \| 'instrumental' \| 'multimedia'`. |
| `artistic_goal` | `string` | Yes | Must be a string (may be empty for drafts). |
| `audience` | `string` | Yes | Must be a string (may be empty for drafts). |
| `constraints` | `string[]` | Yes | Must be an array. |
| `done_criteria` | `string[]` | Yes | Must be an array. |
| `project_status` | `ProjectStatus` | Yes | `'draft' \| 'in_progress' \| 'audio_pending' \| 'in_review' \| 'approved' \| 'archived'`. |
| `created_at` | `string` | Yes | ISO timestamp (not format-enforced beyond TS type). |
| `updated_at` | `string` | Yes | ISO timestamp updated by `App.tsx` `updateActive`. |

---

## 3. `CreativeBrief` and `StyleOption`

Holds the artistic direction prior to generation or revision.

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| `scene` | `string` | Yes | Must be a string. |
| `emotional_center` | `string` | Yes | Must be a string. |
| `narrative_perspective` | `string` | Yes | Must be a string. |
| `style_options` | `StyleOption[]` | Yes | Must be an array. Each option has `id`, `label`, `description`, `mood_tags: string[]`, `references: string[]`. |
| `selected_style_ref` | `string \| null` | Yes | ID of selected `StyleOption` or `null`. |
| `exclusions` | `string[]` | Yes | Must be an array of strings to avoid. |

---

## 4. `TaskPlan` and `Task` (`TaskNode`)

> **Implementation Note:** In v0.1, there is **no separate `TaskPlan` wrapper object**. The task plan is represented directly as `tasks: TaskNode[]` on `CPSPUProjectBundle`.

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| `task_id` | `string` | Yes | Non-empty, unique within `tasks`. |
| `title` | `string` | Yes | Display title. |
| `domain_module` | `DomainModuleId` | Yes | `'core' \| 'literary' \| 'music' \| 'multimedia' \| 'ccl' \| 'export'`. |
| `depends_on` | `string[]` | Yes | Array; each ID must exist in `tasks`, no self-dependency, no cycles (Kahn's algorithm). |
| `input_artifact_ids` | `string[]` | Yes | Referenced logical artifact IDs. |
| `output_artifact_type` | `ArtifactType` | No | Optional artifact type produced by task. |
| `executor_type` | `'human' \| 'ai' \| 'deterministic'` | Yes | Execution actor category. |
| `execution_mode` | `'real' \| 'manual' \| 'simulated'` | Yes | Mode indicator. |
| `task_status` | `TaskStatus` | Yes | `'pending' \| 'ready' \| 'in_progress' \| 'needs_recheck' \| 'blocked' \| 'completed' \| 'skipped' \| 'not_applicable'`. |
| `notes` | `string` | No | Optional guidance notes. |

---

## 5. `Artifact` (`ArtifactVersion<TPayload>`) and `ArtifactProvenance`

> **Implementation Note:** Every artifact is stored directly as an immutable `ArtifactVersion` record in `bundle.artifacts`. Logical grouping uses `artifact_id` and `logical_key`.

### `ArtifactVersion<TPayload>`

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| `artifact_id` | `string` | Yes | Non-empty string. Unique pair with `version` (`artifact_id@vN`). |
| `logical_key` | `string` | Yes | Stable logical key (e.g., `main_lyrics`, `character_passport`). |
| `version` | `number` | Yes | Positive integer (`>= 1`). |
| `parent_version` | `number` | No | Previous version number (`maxVersion`) when created via `createArtifactRevision`. |
| `artifact_type` | `ArtifactType` | Yes | `'lyrics' \| 'music_passport' \| 'vocal_profile' \| 'character_passport' \| 'visual_passport' \| 'poetic_review' \| 'export_prompt_pack'`. |
| `title` | `string` | Yes | Must be a string. |
| `status` | `ArtifactStatus` | Yes | `'draft' \| 'keep' \| 'approved' \| 'superseded'`. |
| `revision_reason` | `string` | No | Defaults to `'Новая версия'` when omitted in `createArtifactRevision`. |
| `changed_fragment_refs` | `string[]` | No | Section/fragment IDs modified in this revision (used by `ChangeImpact`). |
| `payload` | `ArtifactPayload` | Yes | Must be a non-null plain object (union of typed payloads below). |
| `provenance` | `ArtifactProvenance` | Yes | Must be a non-null plain object. |

### `ArtifactProvenance`

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `input_artifact_refs` | `ArtifactRef[]` | Yes | List of `{ artifact_id: string; version: number }`. |
| `executor_id` | `string` | Yes | E.g., `'human:author'`, `'ai:gemini'`. |
| `model_or_service` | `string` | Yes | E.g., `'manual'`, `'gemini-helium'`. |
| `prompt_version` | `string` | No | Optional prompt tag. |
| `generation_params` | `Record<string, string \| number \| boolean>` | No | Optional generation metadata. |
| `created_at` | `string` | Yes | ISO timestamp set automatically by `createArtifactRevision`. |

### Concrete Payload Types

- **`LyricsPayload`:** `language`, `sections: LyricSection[]` (`section_id`, `kind`, `label`, `lines: string[]`, optional `breath_marks`, `prosody_notes`), optional `free_notes`.
- **`MusicPassportPayload`:** `genre_blend`, `tempo_bpm_range`, `time_signature`, `key_or_mode`, `density_profile`, `tension_curve`, `instrumentation: string[]`, `dramaturgy_segments: DramaturgySegment[]` (`id`, `section_ref`, `genre_or_texture`, `energy_level`, `transition_note`), `genre_transitions_rationale`, `exclusions: string[]`.
- **`VocalProfilePayload`:** `profile_name`, optional `character_ref`, `physical_age_note`, `vocal_delivery_style`, `register_and_timbre`, `articulation_and_breathing`, `emotional_arc`, `exclusions: string[]`.
- **`CharacterPassportPayload`:** `name`, `role_or_archetype`, `voice_and_traits`, `emotional_core`, `constraints: string[]`. *(Stored as an `ArtifactVersion` with `artifact_type: 'character_passport'` — see `MultimediaSection.tsx` and `App.tsx`.)*
- **`VisualPassportPayload`:** `visual_concept`, `palette_notes`, `lighting_and_atmosphere`, `scene_references: string[]`, `exclusions: string[]`. *(Stored as an `ArtifactVersion` with `artifact_type: 'visual_passport'`.)*
- **`PoeticReviewPayload`:** `language`, `source_status` (`'built_in_rules' \| 'ai_review' \| 'human_review'`), `target_lyrics_ref`, `formal_checks: DeterministicLineCheck[]`, `formal_level_notes`, `speech_level_notes`, `artistic_level_notes`, `poetic_to_music_fit_notes`, `reviewer_summary`.
- **`ExportPromptPackPayload`:** `style_prompt`, `vocal_direction`, `lyrics_block`, `exclusions_block`, `honest_audio_notice`. *(Constructed on demand in `export.ts`; not persisted as a separate artifact automatically unless saved explicitly.)*

---

## 6. Coherence Entities

### `CoherenceAnchor`

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| `anchor_id` | `string` | Yes | Non-empty string. |
| `version` | `number` | Yes | Positive integer (`>= 1`). |
| `title` | `string` | Yes | Must be a string. |
| `statement` | `string` | Yes | Must be a string. |
| `status` | `'active' \| 'superseded'` | Yes | Enforced by `validateProjectBundle`. |
| `supersedes_anchor_id` | `string` | No | Points to previous anchor version when superseded. |
| `revision_reason` | `string` | No | Reason for superseding. |
| `locked_artifact_refs` | `ArtifactRef[]` | Yes | Artifact versions locked to this anchor. |
| `created_at` | `string` | Yes | ISO timestamp. |

### `CoherenceLink`

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| `link_id` | `string` | Yes | Non-empty string. |
| `title` | `string` | Yes | Display label. |
| `source_artifact_id` | `string` | Yes | Non-empty string; checked against `artifacts` (missing → warning). |
| `source_fragment_ref` | `string` | No | Optional section/fragment scope (e.g., `'verse_2'`). |
| `target_artifact_id` | `string` | Yes | Non-empty string; checked against `artifacts` (missing → warning). |
| `target_fragment_ref` | `string` | No | Optional target section/fragment scope. |
| `relation_type` | `CoherenceRelationType` | Yes | `'theme_alignment' \| 'prosody_to_music' \| 'character_to_vocal' \| 'visual_to_mood' \| 'anchor_lock' \| 'custom'`. |
| `check_mode` | `'deterministic' \| 'ai_review' \| 'human'` | Yes | Verification mechanism. |
| `check_status` | `CoherenceCheckStatus` | Yes | `'unverified' \| 'verified' \| 'needs_recheck' \| 'tension_accepted' \| 'flagged'`. |
| `linked_task_id` | `string` | No | Task switched to `needs_recheck` during `ChangeImpact`. |
| `last_checked_at` | `string` | No | ISO timestamp. |
| `note` | `string` | No | Optional explanation. |

### `CoherenceFinding`

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| `finding_id` | `string` | Yes | Non-empty string. |
| `link_id` | `string` | No | Optional related link. |
| `level` | `'local' \| 'cross_component' \| 'global'` | Yes | Scope level. |
| `severity` | `'note' \| 'attention' \| 'conflict'` | Yes | Qualitative severity (no numeric score). |
| `message` | `string` | Yes | Must be a string; non-empty in `validateCoherenceFinding`. |
| `affected_refs` | `string[]` | Yes | Referenced section/artifact IDs. |
| `intentional_tension` | `boolean` | Yes | If `true`, requires non-empty `tension_rationale`. |
| `tension_rationale` | `string` | Conditional | Strictly required when `intentional_tension === true`. |
| `resolution_status` | `'open' \| 'accepted' \| 'resolved'` | Yes | Lifecycle of the finding. |
| `created_at` | `string` | Yes | ISO timestamp. |

### `ChangeImpact` (`ChangeImpactResult`)

> **Conceptual / Ephemeral Structure:** `ChangeImpact` is **not** persisted as a standalone record in `CPSPUProjectBundle`. It is computed transiently by `propagateChangeImpact()` (`src/core/ccl.ts`) returning: `links`, `tasks`, `affectedLinkIds: string[]`, `affectedTaskIds: string[]`, and `unaffectedVerifiedLinkCount: number`. Its effect is persisted via updated `check_status` / `task_status` values and an `EventLogEntry` (`CHANGE_IMPACT_PROPAGATED`).

---

## 7. `EventLog` (`EventLogEntry`)

> **Implementation Note:** Stored as a newest-first array `bundle.events: EventLogEntry[]` appended via `appendEvent()`.

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| `event_id` | `string` | Yes | Non-empty string (`evt_<ts>_<rand>`). |
| `timestamp` | `string` | Yes | Non-empty ISO string. |
| `actor` | `string` | Yes | E.g., `'human:author'`. |
| `event_type` | `EventType` | Yes | Non-empty string; union of 13 event types in `types.ts` (including `PROJECT_CREATED`, `ARTIFACT_VERSION_CREATED`, `ANCHOR_SUPERSEDED`, `CHANGE_IMPACT_PROPAGATED`, `FINDING_RECORDED`, `REVIEW_RECORDED`, `EXPORT_GENERATED`). |
| `entity_ref` | `string` | Yes | Target ID (e.g., `art_light_lyrics@v2`). |
| `summary` | `string` | Yes | Human-readable Russian event description. |

---

## 8. Validation Gaps to Note

- `validateProjectBundle` validates deep structure for top-level arrays and key fields, but does **not** deeply validate internal fields of `payload` per `artifact_type` (only checks `payload` and `provenance` are plain objects).
- `event_type`, `check_status`, `task_status`, `level`, `severity`, and `resolution_status` are not checked against enum sets inside `validateProjectBundle` (only structural presence/types).
- `CoherenceLink` referential integrity emits non-blocking `warnings` rather than hard `errors` by design.
