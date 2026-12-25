# 04. CPSPU Core and Creative Coherence Layer (CCL)

This document covers the deterministic domain logic in `src/core/dag.ts`, `src/core/artifacts.ts`, `src/core/ccl.ts`, and `src/core/prosody.ts`.

---

## 1. Three Independent Status Axes

CPSPU enforces strict separation of lifecycle axes:

1. **`ProjectStatus`** — readiness of the whole work:
   `draft` → `in_progress` → `audio_pending` → `in_review` → `approved` → `archived`
2. **`TaskStatus`** — progress of a single DAG step:
   `pending`, `ready`, `in_progress`, `needs_recheck`, `blocked`, `completed`, `skipped`, `not_applicable`
3. **`ArtifactStatus`** — lifecycle of one immutable artifact version:
   `draft`, `keep`, `approved`, `superseded`

Updating one axis does not silently overwrite the others (except explicit `ChangeImpact`, which switches impacted non-`not_applicable` tasks to `needs_recheck`, and approving a new version of an artifact, which moves any previously `approved` version of the same `artifact_id` to `keep`).

---

## 2. DAG & Adaptive `TaskPlan` (`src/core/dag.ts`)

### Validation (`validateDag`)
Uses **Kahn's algorithm** for topological sorting and cycle detection:
- Rejects duplicate `task_id` entries.
- Rejects missing dependency IDs (`depends_on` referencing nonexistent tasks).
- Rejects self-dependencies (`dep === task.task_id`).
- Detects cycles and reports all remaining nodes not in topological order.
- Creative iteration is performed via new artifact versions and `EventLog` entries — **never** by adding cycles to the task graph.

### Adaptive Plan Generation (`buildDefaultTaskPlan`)
Produces 8 standard task nodes tailored to `WorkType`:
- `task_brief` (`ready`)
- `task_lyrics` (`pending`; `not_applicable` for `instrumental`; `human`/`manual` for `poem_to_song` and `music_for_lyrics`; `ai`/`real` otherwise)
- `task_poetic_review` (`pending`; `not_applicable` for `instrumental`)
- `task_music` (`pending`)
- `task_vocal` (`pending`; `not_applicable` for `instrumental`)
- `task_multimedia` (`pending` only for `multimedia`; `not_applicable` otherwise)
- `task_ccl` (`pending`; dependencies adapt so `instrumental` depends only on `task_music`, and `multimedia` adds `task_multimedia`)
- `task_export` (`pending`, depends on `task_ccl`)

### Actionability (`isTaskActionable`)
Returns `false` for `not_applicable`, `completed`, or `skipped` tasks. Otherwise returns `true` only when every dependency is in `completed`, `skipped`, or `not_applicable`.

---

## 3. Immutable Artifact Versioning (`src/core/artifacts.ts`)

### `createArtifactRevision`
- Computes `nextVersion = maxVersion + 1` for the given `artifact_id`.
- Sets `parent_version` to `maxVersion` when a previous version exists.
- Always initializes the new version with `status: 'draft'`.
- **Preserves history:** previous versions are never deleted:
  - When `markPreviousAs === 'superseded'` and previous version is **not** `approved`, the previous version becomes `superseded`.
  - When `markPreviousAs === 'keep'` and previous version is `draft`, the previous version becomes `keep`. (An already `approved` version remains `approved` until the new version itself is explicitly approved!)
- Records `ArtifactProvenance` with an auto-generated ISO `created_at`.

### `setArtifactVersionStatus`
- Updates the targeted `(artifact_id, version)` status.
- When `nextStatus === 'approved'`, any other previously `approved` version of the same `artifact_id` is demoted to **`keep`** (never deleted or overwritten).

---

## 4. Creative Coherence Layer (`src/core/ccl.ts`)

### `CoherenceAnchor` & Superseding (`supersedeAnchor`)
- Creates a new anchor with `version = prev.version + 1`, `status: 'active'`, `supersedes_anchor_id: prev.anchor_id`, and a new `anchor_id` (`anc_*`).
- Marks the previous anchor as `status: 'superseded'` **without deleting it**.
- Throws if `previousAnchorId` is not found.

### `CoherenceLink` & Localized `ChangeImpact` (`propagateChangeImpact`)
Given `(links, tasks, changedArtifactId, changedFragmentRefs)`:
1. Ignores links where neither `source_artifact_id` nor `target_artifact_id` matches `changedArtifactId` (counts `verified`/`tension_accepted` ones into `unaffectedVerifiedLinkCount`).
2. When `changedFragmentRefs` is non-empty:
   - Reads the relevant fragment ref (`source_fragment_ref` if source matched, else `target_fragment_ref`).
   - **Global links** (no fragment ref) are affected.
   - **Fragment-scoped links** are affected **only if** the fragment ref intersects `changedFragmentRefs`. Unrelated fragment links stay untouched and are counted as unaffected.
3. Affected links have `check_status` switched to `'needs_recheck'`.
4. Any `linked_task_id` on an affected link has its `task_status` switched to `'needs_recheck'` (unless `task_status === 'not_applicable'`).

### `CoherenceFinding` & `intentional_tension`
- `validateCoherenceFinding`: requires non-empty `message`; if `intentional_tension === true`, strictly requires a non-empty (trimmed) `tension_rationale`.
- `recordCoherenceFinding`: validates via `validateCoherenceFinding` (throws on invalid input), generates `finding_id` (`fnd_*`) and `created_at`, and prepends to `findings`.
- `validateProjectBundle` enforces the same `intentional_tension` rule during JSON import and `localStorage` loading.

### Referential Integrity Warnings (`src/core/export.ts`)
- During `validateProjectBundle`, every `CoherenceLink`'s `source_artifact_id` and `target_artifact_id` is checked against the set of `artifact_id` values present in `bundle.artifacts`.
- Missing references produce human-readable entries in `warnings` (e.g., `Связь "lnk_bad_1": исходный артефакт "ghost_src" не найден в списке артефактов проекта.`).
- They do **not** fail validation or delete the link, allowing authors to open and repair partially inconsistent projects safely.

---

## 5. Built-In Prosody Adapters (`src/core/prosody.ts`)

All four languages (`ru`, `uk`, `en`, `other`) currently run with `sourceStatus: 'built_in_rules'`:
- `estimateSyllables`: regex vowel-cluster heuristic (with bracketed markers `[...]` stripped).
- `checkSectionBase`: flags empty sections, syllable length jumps (`max - min >= 6 && max >= 14`), long lines (`> 16` estimated syllables), duplicate consecutive lines outside choruses, and small marker lists (`RU_CLERICAL_MARKERS` for `ru`, `UK_CALQUE_MARKERS` for `uk`).
- `diffLyricsSections`: compares `kind`, `label`, `lines`, and `breath_marks` by `section_id` to compute `changed_fragment_refs` for `ChangeImpact`.

---

## 6. Implemented vs. Limitations

| Area | Implemented | Limitation / Deferred |
|------|-------------|-----------------------|
| DAG & `WorkType` | Full Kahn's validation + 6 adaptive templates | No visual drag-and-drop graph editor; tasks are edited as a list. |
| Artifact versioning | Immutable `vN`, provenance, `keep`/`approved`/`superseded` | No binary/audio blobs; no automated structural diff for non-lyric payloads. |
| `ChangeImpact` | Fragment-scoped link & task invalidation | Does not recursively traverse downstream artifact dependency chains (`A → B → C` requires explicit links). |
| `CoherenceLink` integrity | Non-blocking warnings on missing `artifact_id` | Does not verify that `source_fragment_ref` / `target_fragment_ref` exists inside the referenced lyrics sections. |
| Prosody adapters | Built-in vowel heuristic + small cliché/calque lists | No dictionary-based stress, meter, or rhyme detection (`Ukrainian-Poetry-Studio` not connected). |
