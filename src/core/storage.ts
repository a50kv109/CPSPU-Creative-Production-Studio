import { validateProjectBundle } from './export';
import { CPSPUProjectBundle } from './types';

export type StorageLoadStatus = 'empty' | 'ok' | 'partial_corrupt' | 'corrupt';

export interface StorageLoadResult {
  status: StorageLoadStatus;
  projects: CPSPUProjectBundle[];
  error: string | null;
  warnings: string[];
  skippedCount: number;
  backupCreated: boolean;
  backupError: string | null;
}

export interface ProjectRepository {
  loadAll(): CPSPUProjectBundle[];
  loadWithStatus?(): StorageLoadResult;
  saveAll(projects: CPSPUProjectBundle[]): boolean | void;
  getActiveProjectId(): string | null;
  setActiveProjectId(id: string | null): void;
  getLastError?(): string | null;
  isAutoSaveBlocked?(): boolean;
}

export const PROJECTS_KEY = 'cpspu_studio_projects_v01';
export const PROJECTS_BACKUP_KEY = 'cpspu_studio_projects_v01_backup';
export const ACTIVE_KEY = 'cpspu_studio_active_project_v01';

export class LocalStorageRepository implements ProjectRepository {
  private lastError: string | null = null;
  private autoSaveBlocked = false;
  private lastLoadResult: StorageLoadResult | null = null;

  getLastError(): string | null {
    return this.lastError;
  }

  isAutoSaveBlocked(): boolean {
    return this.autoSaveBlocked;
  }

  getLastLoadResult(): StorageLoadResult | null {
    return this.lastLoadResult;
  }

  private createBackup(raw: string): { backupCreated: boolean; backupError: string | null } {
    try {
      window.localStorage.setItem(PROJECTS_BACKUP_KEY, raw);
      const written = window.localStorage.getItem(PROJECTS_BACKUP_KEY);
      if (written !== raw) {
        return {
          backupCreated: false,
          backupError: `Проверка резервной копии (${PROJECTS_BACKUP_KEY}) не прошла.`,
        };
      }
      return { backupCreated: true, backupError: null };
    } catch (err) {
      return {
        backupCreated: false,
        backupError: `Не удалось сохранить резервную копию (${PROJECTS_BACKUP_KEY}): ${
          err instanceof Error ? err.message : 'ошибка записи'
        }`,
      };
    }
  }

  loadWithStatus(): StorageLoadResult {
    // Do not wipe an existing error if initialization is triggered twice on damaged storage.
    if (this.lastLoadResult && (this.lastLoadResult.status === 'corrupt' || this.lastLoadResult.status === 'partial_corrupt')) {
      return this.lastLoadResult;
    }

    if (typeof window === 'undefined' || !window.localStorage) {
      const result: StorageLoadResult = {
        status: 'empty',
        projects: [],
        error: null,
        warnings: [],
        skippedCount: 0,
        backupCreated: false,
        backupError: null,
      };
      this.lastError = null;
      this.lastLoadResult = result;
      return result;
    }

    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(PROJECTS_KEY);
    } catch (err) {
      const msg = `Не удалось прочитать localStorage: ${
        err instanceof Error ? err.message : 'ошибка доступа'
      }`;
      console.warn('[CPSPU storage]', msg);
      this.lastError = msg;
      this.autoSaveBlocked = true;
      const result: StorageLoadResult = {
        status: 'corrupt',
        projects: [],
        error: msg,
        warnings: [],
        skippedCount: 0,
        backupCreated: false,
        backupError: null,
      };
      this.lastLoadResult = result;
      return result;
    }

    if (raw === null) {
      // First run: key is genuinely absent.
      const result: StorageLoadResult = {
        status: 'empty',
        projects: [],
        error: null,
        warnings: [],
        skippedCount: 0,
        backupCreated: false,
        backupError: null,
      };
      this.lastError = null;
      this.autoSaveBlocked = false;
      this.lastLoadResult = result;
      return result;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      const backup = this.createBackup(raw);
      const msg = `Повреждённый JSON в localStorage (${PROJECTS_KEY}): ${
        err instanceof Error ? err.message : 'ошибка синтаксиса'
      }`;
      console.warn('[CPSPU storage]', msg, backup.backupError ?? `Резервная копия: ${PROJECTS_BACKUP_KEY}`);
      this.lastError = backup.backupError ? `${msg} ${backup.backupError}` : msg;
      this.autoSaveBlocked = true;
      const result: StorageLoadResult = {
        status: 'corrupt',
        projects: [],
        error: msg,
        warnings: [],
        skippedCount: 0,
        backupCreated: backup.backupCreated,
        backupError: backup.backupError,
      };
      this.lastLoadResult = result;
      return result;
    }

    if (!Array.isArray(parsed)) {
      const backup = this.createBackup(raw);
      const msg = `Ожидался массив проектов в localStorage (${PROJECTS_KEY}).`;
      console.warn('[CPSPU storage]', msg, backup.backupError ?? `Резервная копия: ${PROJECTS_BACKUP_KEY}`);
      this.lastError = backup.backupError ? `${msg} ${backup.backupError}` : msg;
      this.autoSaveBlocked = true;
      const result: StorageLoadResult = {
        status: 'corrupt',
        projects: [],
        error: msg,
        warnings: [],
        skippedCount: 0,
        backupCreated: backup.backupCreated,
        backupError: backup.backupError,
      };
      this.lastLoadResult = result;
      return result;
    }

    const validProjects: CPSPUProjectBundle[] = [];
    const skippedReasons: string[] = [];
    const warnings: string[] = [];

    for (let i = 0; i < parsed.length; i++) {
      const check = validateProjectBundle(parsed[i]);
      if (check.valid && check.bundle) {
        validProjects.push(check.bundle);
        if (check.warnings && check.warnings.length > 0) {
          for (const w of check.warnings) {
            warnings.push(`«${check.bundle.passport.title}»: ${w}`);
          }
        }
      } else {
        skippedReasons.push(`проект [${i}]: ${check.errors[0] ?? 'невалидная структура'}`);
      }
    }

    if (skippedReasons.length > 0) {
      const backup = this.createBackup(raw);
      const msg = `Пропущены некорректные записи в localStorage (${skippedReasons.length}): ${skippedReasons.join(
        '; '
      )}`;
      console.warn('[CPSPU storage]', msg, backup.backupError ?? `Резервная копия: ${PROJECTS_BACKUP_KEY}`);
      this.lastError = backup.backupError ? `${msg} ${backup.backupError}` : msg;
      // Preserve the original array in PROJECTS_KEY until the user explicitly decides otherwise.
      this.autoSaveBlocked = true;
      const result: StorageLoadResult = {
        status: 'partial_corrupt',
        projects: validProjects,
        error: msg,
        warnings,
        skippedCount: skippedReasons.length,
        backupCreated: backup.backupCreated,
        backupError: backup.backupError,
      };
      this.lastLoadResult = result;
      return result;
    }

    const result: StorageLoadResult = {
      status: 'ok',
      projects: validProjects,
      error: null,
      warnings,
      skippedCount: 0,
      backupCreated: false,
      backupError: null,
    };
    this.lastError = null;
    this.autoSaveBlocked = false;
    this.lastLoadResult = result;
    return result;
  }

  loadAll(): CPSPUProjectBundle[] {
    return this.loadWithStatus().projects;
  }

  saveAll(projects: CPSPUProjectBundle[]): boolean {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    if (this.autoSaveBlocked) {
      const msg = `Автозапись приостановлена для защиты исходных данных в localStorage (${PROJECTS_KEY}).`;
      this.lastError = msg;
      console.warn('[CPSPU storage]', msg);
      return false;
    }
    try {
      window.localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
      this.lastError = null;
      return true;
    } catch (err) {
      this.lastError = `Не удалось сохранить проекты в localStorage: ${
        err instanceof Error ? err.message : 'ошибка записи'
      }`;
      console.warn('[CPSPU storage]', this.lastError);
      return false;
    }
  }

  getActiveProjectId(): string | null {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    try {
      return window.localStorage.getItem(ACTIVE_KEY);
    } catch {
      return null;
    }
  }

  setActiveProjectId(id: string | null): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      if (id === null) {
        window.localStorage.removeItem(ACTIVE_KEY);
      } else {
        window.localStorage.setItem(ACTIVE_KEY, id);
      }
    } catch (err) {
      this.lastError = `Не удалось обновить активный проект в localStorage: ${
        err instanceof Error ? err.message : 'ошибка записи'
      }`;
      console.warn('[CPSPU storage]', this.lastError);
    }
  }
}

