# 05. CPSPU Storage and Recovery

This document describes client-side persistence implemented in `src/core/storage.ts` (`LocalStorageRepository`) and wired in `src/App.tsx` (hardened in Stabilization Patch 01 and Data Preservation Patch 03).

---

## 1. Storage Keys & Format

| Constant | Key Name | Contents |
|----------|----------|----------|
| `PROJECTS_KEY` | `cpspu_studio_projects_v01` | JSON-serialized array of `CPSPUProjectBundle[]`. |
| `PROJECTS_BACKUP_KEY` | `cpspu_studio_projects_v01_backup` | Exact raw string snapshot written **before** treating storage as damaged (`corrupt` or `partial_corrupt`). |
| `ACTIVE_KEY` | `cpspu_studio_active_project_v01` | String `passport.id` of the currently selected project. |

---

## 2. Four-State Loading (`loadWithStatus()`)

```mermaid
stateDiagram-v2
  [*] --> CheckKey: App mount (called ONCE via useRef)
  CheckKey --> empty: raw === null (first run)
  CheckKey --> corrupt: getItem throws
  CheckKey --> ParseJSON: raw !== null
  ParseJSON --> corrupt: JSON.parse fails or !Array.isArray(parsed)
  ParseJSON --> ValidateItems: Array of entries
  ValidateItems --> ok: 0 invalid entries
  ValidateItems --> partial_corrupt: >= 1 invalid entry

  empty --> SeedAndSave: Create 5 seeds, saveAll(seeds)
  ok --> LoadValid: Render valid projects (no auto-write on mount)
  corrupt --> BackupAndBlock: createBackup(raw), autoSaveBlocked = true, demo seeds IN MEMORY only
  partial_corrupt --> BackupAndBlock: createBackup(raw), autoSaveBlocked = true, render valid entries (or seeds in memory if 0 valid)
```

### Detailed States (`StorageLoadStatus`)

1. **`empty`** — `localStorage.getItem(PROJECTS_KEY) === null` (genuine first run). `App.tsx` creates the 5 seed projects and calls `repository.saveAll(seeds)`.
2. **`ok`** — Valid JSON array where every item passes `validateProjectBundle`. Referential integrity warnings on `CoherenceLink` (if any) are surfaced in the warning banner without blocking load. `autoSaveBlocked = false`. Note: an explicit empty array `"[]"` also yields `status: 'ok'`, `projects: []`.
3. **`partial_corrupt`** — Valid JSON array containing both valid and invalid entries. Valid projects are returned; invalid ones are counted in `skippedCount` and described in `error`. The **entire original raw string** is copied to `PROJECTS_BACKUP_KEY`. `autoSaveBlocked = true` prevents overwriting `PROJECTS_KEY` automatically.
4. **`corrupt`** — Storage read error, invalid JSON syntax, or non-array root value. If `raw` was read, it is copied verbatim to `PROJECTS_BACKUP_KEY`. `autoSaveBlocked = true` prevents any automatic overwrite of `PROJECTS_KEY`. `App.tsx` opens the 5 demo projects **strictly in memory** so the author can keep using the studio without destroying original data.

---

## 3. Backup Verification & Auto-Save Lock

- **`createBackup(raw)`:** Writes `raw` to `PROJECTS_BACKUP_KEY` and reads it back (`getItem(PROJECTS_BACKUP_KEY) === raw`) to confirm integrity. Write or verification failures return `{ backupCreated: false, backupError }`.
- **Fail-safe overwrite lock:** Whenever `status` is `corrupt` or `partial_corrupt` — **even if `createBackup` fails** — `this.autoSaveBlocked` is set to `true`.
- **`saveAll(projects): boolean`:** Returns `false` immediately without touching `PROJECTS_KEY` if `autoSaveBlocked === true`. Otherwise catches write errors (e.g., `QuotaExceededError`), records `lastError`, and returns `false`.
- **Sticky error on repeated reads:** Calling `loadAll()` or `loadWithStatus()` again on the same `LocalStorageRepository` instance after a `corrupt` or `partial_corrupt` load returns the cached `StorageLoadResult` without clearing `lastError`.
- **Single-shot app initialization:** `src/App.tsx` stores `repository.loadWithStatus()` in `initialLoadRef` before initializing React state, avoiding double reads. The save `useEffect` skips the initial mount write so existing or damaged storage is never touched automatically on page load.

---

## 4. User-Visible Warnings & Honest Save Feedback

- **`role="alert"` banner** at the top of `<main>` in `src/App.tsx` describes:
  - `corrupt`: parse/read failure reason, backup key status (created vs. failed), and note that session changes are in memory only.
  - `partial_corrupt`: exact `skippedCount`, backup key status, and note that original storage is not overwritten automatically.
  - `ok` with `warnings`: first `CoherenceLink` referential integrity warning and total warning count.
  - The banner includes a minimal «Скрыть» button to dismiss it visually without altering storage locks.
- **Project creation / import while locked:** Toasts explicitly state that auto-save is paused to protect original storage.
- **Write error during session:** `useEffect` detects `saveAll(projects) === false`, updates the alert banner, and shows an error toast (no false success confirmation).

### Subtle Observation (Minor Edge Case)
In `src/App.tsx`, inside the `useState` initializer for `initialLoad.status === 'empty'`, `repository.saveAll(seeds)` does not inspect the boolean return value directly at that line. However, the initial-mount `useEffect` checks `if (initialLoad.status === 'empty' && repository.getLastError())` and surfaces the error banner and toast if that write failed. Checking the return value explicitly (or moving the initial seed save out of the render initializer) is noted as a low-priority cleanup item for a future patch.

---

## 5. Actual Recovery Scenarios

| Scenario | State of `PROJECTS_KEY` | State of `PROJECTS_BACKUP_KEY` | UI Behavior |
|----------|-------------------------|--------------------------------|-------------|
| First launch (`null`) | Written with 5 seed projects | Not created | Normal studio, no alert. |
| Corrupt JSON (`"{broken-by-test"`) | **Unchanged** (`"{broken-by-test"`) | Identical copy (`"{broken-by-test"`) | Amber alert banner, 5 demo projects in memory, `saveAll()` returns `false`. |
| Non-array (`{"wrong":true}`) | **Unchanged** (`{"wrong":true}`) | Identical copy (`{"wrong":true}`) | Amber alert banner, demo projects in memory, `saveAll()` returns `false`. |
| Mixed array (`[valid0, {bad}, valid1]`) | **Unchanged** (full original array) | Identical copy (full original array) | Amber alert banner citing `1 пропущено`, 2 valid projects available, `saveAll()` returns `false`. |
| Backup write throws `QuotaExceededError` | **Unchanged** | Not written / error reported | Alert reports backup failure, `autoSaveBlocked = true`, `saveAll()` returns `false`. |

---

## 6. Browser Storage Limitations

- **Per-browser / per-origin only:** No cloud backup, server persistence, or multi-device sync in v0.1.
- **Quota limit:** Typical browser `localStorage` quota is ~5 MB per origin; large revision histories or many projects can hit `QuotaExceededError`. (In fact, creating a backup temporarily doubles storage footprint for `PROJECTS_KEY`.)
- **No built-in recovery UI:** While raw damaged JSON is safely preserved in `cpspu_studio_projects_v01_backup` and `PROJECTS_KEY`, there is no in-app JSON repair wizard or explicit "reset storage / export backup key" button yet. Users must inspect/export the backup via browser DevTools or import a previously exported JSON file.
