import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  BookOpen,
  Compass,
  Download,
  GitBranch,
  Layers,
  Menu,
  Music,
  Plus,
  Upload,
  X,
} from 'lucide-react';
import {
  appendEvent,
  createArtifactRevision,
  makeId,
  setArtifactVersionStatus,
} from './core/artifacts';
import {
  propagateChangeImpact,
  recordCoherenceFinding,
  supersedeAnchor,
} from './core/ccl';
import { buildDefaultTaskPlan } from './core/dag';
import { validateAndParseImportJson } from './core/export';
import { createSeedProjects } from './core/fixtures';
import {
  LocalStorageRepository,
  PROJECTS_BACKUP_KEY,
  StorageLoadResult,
} from './core/storage';
import {
  AIStatusInfo,
  ArtifactStatus,
  CharacterPassportPayload,
  CoherenceCheckStatus,
  CoherenceFinding,
  CoherenceLink,
  CPSPUProjectBundle,
  CreativeBrief,
  LanguageCode,
  LyricsPayload,
  MusicPassportPayload,
  PoeticReviewPayload,
  PROJECT_STATUS_LABELS,
  ProjectPassport,
  ProjectStatus,
  StudioView,
  TaskStatus,
  VisualPassportPayload,
  VocalProfilePayload,
  WORK_TYPE_LABELS,
  WorkType,
} from './core/types';
import { fetchAiStatus } from './services/aiClient';
import { BriefView } from './components/BriefView';
import { CoherenceView } from './components/CoherenceView';
import { ExportModal } from './components/ExportModal';
import { LiteraryStudio } from './components/LiteraryStudio';
import { MusicStudio } from './components/MusicStudio';
import { NewProjectModal } from './components/NewProjectModal';
import { RegistryView } from './components/RegistryView';
import { WorkflowView } from './components/WorkflowView';

const repository = new LocalStorageRepository();

const NAV_ITEMS: Array<{ id: StudioView; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'brief', label: 'Creative Brief', icon: Compass },
  { id: 'workflow', label: 'Creative Workflow', icon: GitBranch },
  { id: 'literary', label: 'Literary Studio', icon: BookOpen },
  { id: 'music', label: 'Music Studio', icon: Music },
  { id: 'coherence', label: 'Coherence Layer', icon: Layers },
  { id: 'registry', label: 'Registry & Review', icon: Archive },
];

function buildStorageWarningMessage(loadResult: StorageLoadResult): string | null {
  if (loadResult.status === 'corrupt') {
    const backupNote = loadResult.backupCreated
      ? `Исходное содержимое сохранено в резервную копию (${PROJECTS_BACKUP_KEY}).`
      : loadResult.backupError ?? 'Резервную копию создать не удалось.';
    return `Не удалось прочитать сохранённые проекты: ${loadResult.error ?? 'повреждённый JSON'}. ${backupNote} Автоматическая перезапись исходного хранилища отключена; изменения этой сессии работают в памяти.`;
  }
  if (loadResult.status === 'partial_corrupt') {
    const backupNote = loadResult.backupCreated
      ? `Исходный массив полностью сохранён в резервную копию (${PROJECTS_BACKUP_KEY}).`
      : loadResult.backupError ?? 'Резервную копию создать не удалось.';
    return `Обнаружены повреждённые записи (${loadResult.skippedCount} пропущено). Корректные проекты загружены. ${backupNote} Исходное хранилище не перезаписывается автоматически.`;
  }
  if (loadResult.warnings.length > 0) {
    return `Замечания по связям проектов (${loadResult.warnings.length}): ${loadResult.warnings[0]}`;
  }
  return null;
}

export default function App() {
  const initialLoadRef = useRef<StorageLoadResult | null>(null);
  if (initialLoadRef.current === null) {
    initialLoadRef.current = repository.loadWithStatus();
  }
  const initialLoad = initialLoadRef.current;

  const [projects, setProjects] = useState<CPSPUProjectBundle[]>(() => {
    if (initialLoad.status === 'empty') {
      const seeds = createSeedProjects();
      repository.saveAll(seeds);
      return seeds;
    }
    if (initialLoad.status === 'ok' || initialLoad.status === 'partial_corrupt') {
      if (initialLoad.projects.length > 0) return initialLoad.projects;
      if (initialLoad.status === 'ok') return [];
    }
    // Corrupt storage (or partial_corrupt with 0 valid entries):
    // open demo projects strictly in memory without touching localStorage.
    return createSeedProjects();
  });

  const [activeId, setActiveId] = useState<string>(() => {
    const savedId = repository.getActiveProjectId();
    const list = initialLoad.projects.length > 0 ? initialLoad.projects : projects;
    if (savedId && list.some((p) => p.passport.id === savedId)) return savedId;
    return list[0]?.passport.id ?? '';
  });

  const [view, setView] = useState<StudioView>('brief');
  const [aiStatus, setAiStatus] = useState<AIStatusInfo | null>(null);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toast, setToast] = useState<{ tone: 'info' | 'error'; message: string } | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(() =>
    buildStorageWarningMessage(initialLoad)
  );
  const importInputRef = useRef<HTMLInputElement>(null);
  const hasMountedRef = useRef(false);
  const saveErrorNotifiedRef = useRef(false);

  const showToast = (message: string, tone: 'info' | 'error' = 'info') => {
    setToast({ tone, message });
    window.setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 4500);
  };

  useEffect(() => {
    // Skip initial mount so damaged/existing storage is never overwritten automatically.
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      if (initialLoad.status === 'empty' && repository.getLastError()) {
        const errMsg = repository.getLastError()!;
        setStorageWarning(errMsg);
        showToast(errMsg, 'error');
      }
      return;
    }
    const saved = repository.saveAll(projects);
    if (!saved && !saveErrorNotifiedRef.current) {
      const errMsg =
        repository.getLastError() ?? 'Не удалось сохранить изменения в localStorage.';
      saveErrorNotifiedRef.current = true;
      setStorageWarning(errMsg);
      showToast(errMsg, 'error');
    } else if (saved) {
      saveErrorNotifiedRef.current = false;
    }
  }, [projects, initialLoad]);

  useEffect(() => {
    repository.setActiveProjectId(activeId || null);
  }, [activeId]);

  useEffect(() => {
    fetchAiStatus()
      .then(setAiStatus)
      .catch(() => setAiStatus(null));
  }, []);

  const activeProject = useMemo(
    () => projects.find((p) => p.passport.id === activeId) ?? projects[0],
    [projects, activeId]
  );

  const updateActive = (updater: (proj: CPSPUProjectBundle) => CPSPUProjectBundle) => {
    if (!activeProject) return;
    setProjects((prev) =>
      prev.map((p) => {
        if (p.passport.id !== activeProject.passport.id) return p;
        const next = updater(p);
        return {
          ...next,
          passport: {
            ...next.passport,
            updated_at: new Date().toISOString(),
          },
        };
      })
    );
  };

  const handleCreateProject = (input: {
    title: string;
    language: LanguageCode;
    work_type: WorkType;
    artistic_goal: string;
    audience: string;
  }) => {
    const id = makeId('proj');
    const now = new Date().toISOString();
    const newProj: CPSPUProjectBundle = {
      format: 'cpspu-project',
      format_version: '0.1.0',
      exported_at: now,
      passport: {
        id,
        schema_version: '0.1',
        title: input.title,
        language: input.language,
        work_type: input.work_type,
        artistic_goal: input.artistic_goal,
        audience: input.audience,
        constraints: [],
        done_criteria: [],
        project_status: 'draft',
        created_at: now,
        updated_at: now,
      },
      brief: {
        scene: '',
        emotional_center: '',
        narrative_perspective: '',
        style_options: [],
        selected_style_ref: null,
        exclusions: [],
      },
      tasks: buildDefaultTaskPlan(input.work_type),
      artifacts: [],
      anchors: [],
      links: [],
      findings: [],
      events: [
        {
          event_id: makeId('evt'),
          timestamp: now,
          actor: 'human:author',
          event_type: 'PROJECT_CREATED',
          entity_ref: id,
          summary: `Создан проект «${input.title}» (${WORK_TYPE_LABELS[input.work_type]}).`,
        },
      ],
    };
    setProjects((prev) => [newProj, ...prev]);
    setActiveId(id);
    setView(input.work_type === 'instrumental' ? 'workflow' : 'brief');
    if (repository.isAutoSaveBlocked()) {
      showToast(
        `Создан проект «${input.title}» (в памяти сессии; автозапись приостановлена для защиты исходного хранилища).`,
        'error'
      );
    } else {
      showToast(`Создан проект «${input.title}».`);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const raw = await file.text();
    const check = validateAndParseImportJson(raw);
    if (!check.valid || !check.bundle) {
      showToast(`Ошибка импорта: ${check.errors[0]}`, 'error');
      return;
    }
    const imported = check.bundle;
    setProjects((prev) => {
      const exists = prev.some((p) => p.passport.id === imported.passport.id);
      if (exists) {
        return prev.map((p) => (p.passport.id === imported.passport.id ? imported : p));
      }
      return [imported, ...prev];
    });
    setActiveId(imported.passport.id);
    const linkWarnings = check.warnings ?? [];
    if (linkWarnings.length > 0) {
      showToast(
        `Импортирован проект «${imported.passport.title}» с предупреждениями по связям (${linkWarnings.length}): ${linkWarnings[0]}`,
        'error'
      );
    } else if (repository.isAutoSaveBlocked()) {
      showToast(
        `Импортирован проект «${imported.passport.title}» (в памяти сессии; автозапись приостановлена для защиты исходного хранилища).`,
        'error'
      );
    } else {
      showToast(`Импортирован проект «${imported.passport.title}».`);
    }
  };

  if (!activeProject) return null;

  const needsRecheckCount = activeProject.links.filter(
    (l) => l.check_status === 'needs_recheck'
  ).length;

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-5 py-4 border-b border-hairline flex items-center justify-between">
        <span className="text-sm font-semibold tracking-tight text-ink whitespace-nowrap">
          CPSPU Studio
        </span>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Закрыть меню"
          className="lg:hidden p-1 text-muted hover:text-ink"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 border-b border-hairline space-y-2.5">
        <label htmlFor="project-switcher" className="block text-xs text-muted">
          Активный проект
        </label>
        <select
          id="project-switcher"
          value={activeProject.passport.id}
          onChange={(e) => {
            setActiveId(e.target.value);
            setMobileNavOpen(false);
          }}
          className="w-full px-2.5 py-2 text-xs font-medium bg-canvas border border-hairline rounded-md text-ink"
        >
          {projects.map((p) => (
            <option key={p.passport.id} value={p.passport.id}>
              {p.passport.title}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setNewProjectOpen(true)}
            className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium text-ink bg-subtle hover:bg-hairline rounded-md transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Новый
          </button>
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium text-muted hover:text-ink bg-canvas border border-hairline rounded-md transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Импорт
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </div>

      <nav aria-label="Рабочие области студии" className="flex-1 p-3 space-y-1">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = view === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setView(id);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                active
                  ? 'bg-accent-soft text-accent'
                  : 'text-muted hover:text-ink hover:bg-subtle'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </span>
              {id === 'coherence' && needsRecheckCount > 0 && (
                <span className="font-mono text-[11px] tabular-nums text-amber-700 font-semibold">
                  {needsRecheckCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-hairline text-[11px] text-muted">
        Локальное хранение в браузере (JSON/MD экспорт доступен сверху).
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-canvas text-ink">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-surface border-r border-hairline sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="w-72 max-w-[85vw] bg-surface border-r border-hairline h-full shadow-xl">
            {sidebarContent}
          </div>
          <button
            type="button"
            aria-label="Закрыть навигацию"
            className="flex-1 bg-zinc-950/30"
            onClick={() => setMobileNavOpen(false)}
          />
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 px-4 lg:px-8 bg-surface border-b border-hairline flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Открыть навигацию"
              className="lg:hidden p-1.5 text-muted hover:text-ink rounded"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="text-sm font-semibold text-ink truncate">
              {activeProject.passport.title}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <label htmlFor="header-project-status" className="sr-only">
              Статус проекта
            </label>
            <select
              id="header-project-status"
              value={activeProject.passport.project_status}
              onChange={(e) => {
                const nextStatus = e.target.value as ProjectStatus;
                updateActive((proj) => ({
                  ...proj,
                  passport: { ...proj.passport, project_status: nextStatus },
                  events: appendEvent(
                    proj.events,
                    'human:author',
                    'PROJECT_STATUS_CHANGED',
                    proj.passport.id,
                    `Статус проекта изменён на «${PROJECT_STATUS_LABELS[nextStatus]}».`
                  ),
                }));
              }}
              className="hidden sm:block text-xs bg-canvas border border-hairline rounded-md px-2.5 py-1.5 text-ink"
            >
              {(Object.keys(PROJECT_STATUS_LABELS) as ProjectStatus[]).map((st) => (
                <option key={st} value={st}>
                  {PROJECT_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setExportOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-accent hover:bg-accent-hover rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Экспорт
            </button>
          </div>
        </header>

        <main className="flex-1 px-5 py-7 lg:px-10 lg:py-9">
          {storageWarning && (
            <div
              role="alert"
              className="mb-6 flex items-start justify-between gap-4 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950"
            >
              <p className="leading-relaxed">{storageWarning}</p>
              <button
                type="button"
                onClick={() => setStorageWarning(null)}
                className="shrink-0 text-amber-900 underline underline-offset-2 hover:text-amber-950"
              >
                Скрыть
              </button>
            </div>
          )}
          {view === 'brief' && (
            <BriefView
              project={activeProject}
              onUpdatePassport={(patch: Partial<ProjectPassport>) =>
                updateActive((proj) => ({
                  ...proj,
                  passport: { ...proj.passport, ...patch },
                }))
              }
              onUpdateBrief={(patch: Partial<CreativeBrief>) =>
                updateActive((proj) => ({
                  ...proj,
                  brief: { ...proj.brief, ...patch },
                  events: appendEvent(
                    proj.events,
                    'human:author',
                    'BRIEF_UPDATED',
                    proj.passport.id,
                    'Обновлён творческий бриф.'
                  ),
                }))
              }
            />
          )}

          {view === 'workflow' && (
            <WorkflowView
              project={activeProject}
              onNavigate={setView}
              onUpdateTaskStatus={(taskId: string, status: TaskStatus) =>
                updateActive((proj) => ({
                  ...proj,
                  tasks: proj.tasks.map((t) =>
                    t.task_id === taskId ? { ...t, task_status: status } : t
                  ),
                  events: appendEvent(
                    proj.events,
                    'human:author',
                    'TASK_STATUS_CHANGED',
                    taskId,
                    `Задача ${taskId}: статус изменён на ${status}.`
                  ),
                }))
              }
            />
          )}

          {view === 'literary' && (
            <LiteraryStudio
              project={activeProject}
              aiStatus={aiStatus}
              onSaveLyricsRevision={({
                payload,
                revisionReason,
                changedFragmentRefs,
                executorId,
                modelOrService,
                markPreviousAs,
              }) => {
                const existing = activeProject.artifacts.find((a) => a.artifact_type === 'lyrics');
                const artId = existing?.artifact_id ?? makeId('art_lyrics');
                const prevVer = existing
                  ? Math.max(
                      ...activeProject.artifacts
                        .filter((a) => a.artifact_id === artId)
                        .map((a) => a.version)
                    )
                  : undefined;

                let impactMsg = '';
                updateActive((proj) => {
                  const { artifacts, created } = createArtifactRevision<LyricsPayload>(
                    proj.artifacts,
                    {
                      artifact_id: artId,
                      logical_key: existing?.logical_key ?? 'main_lyrics',
                      artifact_type: 'lyrics',
                      title: existing?.title ?? `${proj.passport.title} — Текст`,
                      payload,
                      revision_reason: revisionReason,
                      changed_fragment_refs: changedFragmentRefs,
                      provenance: {
                        input_artifact_refs: prevVer ? [{ artifact_id: artId, version: prevVer }] : [],
                        executor_id: executorId,
                        model_or_service: modelOrService,
                      },
                      markPreviousAs,
                    }
                  );

                  const impact = propagateChangeImpact(
                    proj.links,
                    proj.tasks,
                    artId,
                    changedFragmentRefs
                  );

                  impactMsg =
                    impact.affectedLinkIds.length > 0
                      ? `Сохранена версия v${created.version}. ChangeImpact пометил ${impact.affectedLinkIds.length} связ. к перепроверке (остальные ${impact.unaffectedVerifiedLinkCount} verified не затронуты).`
                      : `Сохранена версия v${created.version}. Предыдущая версия сохранена (${markPreviousAs}).`;

                  let nextEvents = appendEvent(
                    proj.events,
                    executorId,
                    'ARTIFACT_VERSION_CREATED',
                    `${artId}@v${created.version}`,
                    `Создана версия текста v${created.version} (${changedFragmentRefs.join(', ') || 'полная'}).`
                  );

                  if (impact.affectedLinkIds.length > 0) {
                    nextEvents = appendEvent(
                      nextEvents,
                      'ccl:change_impact',
                      'CHANGE_IMPACT_PROPAGATED',
                      artId,
                      `Помечено связей needs_recheck: ${impact.affectedLinkIds.join(', ')}.`
                    );
                  }

                  return {
                    ...proj,
                    artifacts,
                    links: impact.links,
                    tasks: impact.tasks,
                    events: nextEvents,
                  };
                });
                if (impactMsg) showToast(impactMsg);
              }}
              onSavePoeticReview={(payload: PoeticReviewPayload, executorId, modelOrService) => {
                updateActive((proj) => {
                  const existing = proj.artifacts.find((a) => a.artifact_type === 'poetic_review');
                  const artId = existing?.artifact_id ?? makeId('art_review');
                  const { artifacts, created } = createArtifactRevision<PoeticReviewPayload>(
                    proj.artifacts,
                    {
                      artifact_id: artId,
                      logical_key: 'poetic_integrity_review',
                      artifact_type: 'poetic_review',
                      title: `${proj.passport.title} — Poetic Review`,
                      payload,
                      revision_reason: 'Poetic Integrity Review',
                      provenance: {
                        input_artifact_refs: [payload.target_lyrics_ref],
                        executor_id: executorId,
                        model_or_service: modelOrService,
                      },
                      markPreviousAs: 'keep',
                    }
                  );
                  return {
                    ...proj,
                    artifacts,
                    events: appendEvent(
                      proj.events,
                      executorId,
                      'REVIEW_RECORDED',
                      `${artId}@v${created.version}`,
                      'Сохранён Poetic Integrity Review.'
                    ),
                  };
                });
              }}
            />
          )}

          {view === 'music' && (
            <MusicStudio
              project={activeProject}
              aiStatus={aiStatus}
              onOpenExport={() => setExportOpen(true)}
              onSaveMusicPassport={(payload: MusicPassportPayload, reason) => {
                updateActive((proj) => {
                  const existing = proj.artifacts.find((a) => a.artifact_type === 'music_passport');
                  const artId = existing?.artifact_id ?? makeId('art_music');
                  const { artifacts, created } = createArtifactRevision<MusicPassportPayload>(
                    proj.artifacts,
                    {
                      artifact_id: artId,
                      logical_key: 'main_music_passport',
                      artifact_type: 'music_passport',
                      title: existing?.title ?? `${proj.passport.title} — Музыкальный паспорт`,
                      payload,
                      revision_reason: reason,
                      provenance: {
                        input_artifact_refs: [],
                        executor_id: 'human:author',
                        model_or_service: 'manual',
                      },
                      markPreviousAs: 'keep',
                    }
                  );
                  const impact = propagateChangeImpact(proj.links, proj.tasks, artId, []);
                  showToast(`Сохранена версия музыкального паспорта v${created.version}.`);
                  return {
                    ...proj,
                    artifacts,
                    links: impact.links,
                    tasks: impact.tasks,
                    events: appendEvent(
                      proj.events,
                      'human:author',
                      'ARTIFACT_VERSION_CREATED',
                      `${artId}@v${created.version}`,
                      reason
                    ),
                  };
                });
              }}
              onSaveVocalProfile={(payload: VocalProfilePayload, reason) => {
                updateActive((proj) => {
                  const existing = proj.artifacts.find((a) => a.artifact_type === 'vocal_profile');
                  const artId = existing?.artifact_id ?? makeId('art_vocal');
                  const { artifacts, created } = createArtifactRevision<VocalProfilePayload>(
                    proj.artifacts,
                    {
                      artifact_id: artId,
                      logical_key: 'main_vocal_profile',
                      artifact_type: 'vocal_profile',
                      title: payload.profile_name || `${proj.passport.title} — Вокальный профиль`,
                      payload,
                      revision_reason: reason,
                      provenance: {
                        input_artifact_refs: [],
                        executor_id: 'human:author',
                        model_or_service: 'manual',
                      },
                      markPreviousAs: 'keep',
                    }
                  );
                  showToast(`Сохранена версия вокального профиля v${created.version}.`);
                  return {
                    ...proj,
                    artifacts,
                    events: appendEvent(
                      proj.events,
                      'human:author',
                      'ARTIFACT_VERSION_CREATED',
                      `${artId}@v${created.version}`,
                      reason
                    ),
                  };
                });
              }}
              onSaveCharacter={(payload: CharacterPassportPayload, reason) => {
                updateActive((proj) => {
                  const existing = proj.artifacts.find(
                    (a) => a.artifact_type === 'character_passport'
                  );
                  const artId = existing?.artifact_id ?? makeId('art_char');
                  const { artifacts, created } = createArtifactRevision<CharacterPassportPayload>(
                    proj.artifacts,
                    {
                      artifact_id: artId,
                      logical_key: 'character_passport',
                      artifact_type: 'character_passport',
                      title: `Персонаж — ${payload.name || proj.passport.title}`,
                      payload,
                      revision_reason: reason,
                      provenance: {
                        input_artifact_refs: [],
                        executor_id: 'human:author',
                        model_or_service: 'manual',
                      },
                      markPreviousAs: 'keep',
                    }
                  );
                  showToast(`Сохранён паспорт персонажа v${created.version}.`);
                  return {
                    ...proj,
                    artifacts,
                    events: appendEvent(
                      proj.events,
                      'human:author',
                      'ARTIFACT_VERSION_CREATED',
                      `${artId}@v${created.version}`,
                      reason
                    ),
                  };
                });
              }}
              onSaveVisual={(payload: VisualPassportPayload, reason) => {
                updateActive((proj) => {
                  const existing = proj.artifacts.find(
                    (a) => a.artifact_type === 'visual_passport'
                  );
                  const artId = existing?.artifact_id ?? makeId('art_visual');
                  const { artifacts, created } = createArtifactRevision<VisualPassportPayload>(
                    proj.artifacts,
                    {
                      artifact_id: artId,
                      logical_key: 'visual_passport',
                      artifact_type: 'visual_passport',
                      title: `Визуальный паспорт — ${proj.passport.title}`,
                      payload,
                      revision_reason: reason,
                      provenance: {
                        input_artifact_refs: [],
                        executor_id: 'human:author',
                        model_or_service: 'manual',
                      },
                      markPreviousAs: 'keep',
                    }
                  );
                  showToast(`Сохранён визуальный паспорт v${created.version}.`);
                  return {
                    ...proj,
                    artifacts,
                    events: appendEvent(
                      proj.events,
                      'human:author',
                      'ARTIFACT_VERSION_CREATED',
                      `${artId}@v${created.version}`,
                      reason
                    ),
                  };
                });
              }}
            />
          )}

          {view === 'coherence' && (
            <CoherenceView
              project={activeProject}
              aiStatus={aiStatus}
              onAddAnchor={(title, statement) =>
                updateActive((proj) => {
                  const id = makeId('anc');
                  return {
                    ...proj,
                    anchors: [
                      {
                        anchor_id: id,
                        version: 1,
                        title,
                        statement,
                        status: 'active',
                        locked_artifact_refs: [],
                        created_at: new Date().toISOString(),
                      },
                      ...proj.anchors,
                    ],
                    events: appendEvent(
                      proj.events,
                      'human:author',
                      'ANCHOR_CREATED',
                      id,
                      `Создан якорь «${title}».`
                    ),
                  };
                })
              }
              onSupersedeAnchor={(anchorId, statement, reason) =>
                updateActive((proj) => {
                  const prev = proj.anchors.find((a) => a.anchor_id === anchorId);
                  if (!prev) return proj;
                  const { anchors, created } = supersedeAnchor(
                    proj.anchors,
                    anchorId,
                    statement,
                    prev.title,
                    reason,
                    prev.locked_artifact_refs
                  );
                  showToast(`Создана версия якоря v${created.version}.`);
                  return {
                    ...proj,
                    anchors,
                    events: appendEvent(
                      proj.events,
                      'human:author',
                      'ANCHOR_SUPERSEDED',
                      created.anchor_id,
                      `Якорь «${prev.title}» пересмотрен (${reason}).`
                    ),
                  };
                })
              }
              onAddLink={(input: Omit<CoherenceLink, 'link_id' | 'check_status'>) =>
                updateActive((proj) => {
                  const id = makeId('lnk');
                  return {
                    ...proj,
                    links: [
                      ...proj.links,
                      {
                        ...input,
                        link_id: id,
                        check_status: 'unverified',
                      },
                    ],
                    events: appendEvent(
                      proj.events,
                      'human:author',
                      'LINK_UPDATED',
                      id,
                      `Добавлена связь «${input.title}».`
                    ),
                  };
                })
              }
              onUpdateLinkStatus={(linkId: string, status: CoherenceCheckStatus) =>
                updateActive((proj) => ({
                  ...proj,
                  links: proj.links.map((l) =>
                    l.link_id === linkId
                      ? { ...l, check_status: status, last_checked_at: new Date().toISOString() }
                      : l
                  ),
                  events: appendEvent(
                    proj.events,
                    'human:author',
                    'LINK_UPDATED',
                    linkId,
                    `Статус связи изменён на ${status}.`
                  ),
                }))
              }
              onAddFinding={(input: Omit<CoherenceFinding, 'finding_id' | 'created_at'>) =>
                updateActive((proj) => ({
                  ...proj,
                  findings: recordCoherenceFinding(proj.findings, input),
                  events: appendEvent(
                    proj.events,
                    'human:author',
                    'FINDING_RECORDED',
                    proj.passport.id,
                    input.intentional_tension
                      ? `Зафиксирован намеренный контраст: ${input.message}`
                      : `Добавлена находка: ${input.message}`
                  ),
                }))
              }
              onUpdateFindingResolution={(findingId, resolution_status) =>
                updateActive((proj) => ({
                  ...proj,
                  findings: proj.findings.map((f) =>
                    f.finding_id === findingId ? { ...f, resolution_status } : f
                  ),
                }))
              }
            />
          )}

          {view === 'registry' && (
            <RegistryView
              project={activeProject}
              onOpenExport={() => setExportOpen(true)}
              onUpdateArtifactStatus={(artifactId: string, version: number, status: ArtifactStatus) =>
                updateActive((proj) => ({
                  ...proj,
                  artifacts: setArtifactVersionStatus(proj.artifacts, artifactId, version, status),
                  events: appendEvent(
                    proj.events,
                    'human:author',
                    'ARTIFACT_STATUS_CHANGED',
                    `${artifactId}@v${version}`,
                    `Статус версии v${version} изменён на ${status}.`
                  ),
                }))
              }
            />
          )}
        </main>
      </div>

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 max-w-md px-4 py-3 text-xs font-medium rounded-md border shadow-md ${
            toast.tone === 'error'
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-surface border-hairline text-ink'
          }`}
        >
          {toast.message}
        </div>
      )}

      <NewProjectModal
        open={newProjectOpen}
        onClose={() => setNewProjectOpen(false)}
        onCreate={handleCreateProject}
      />

      <ExportModal
        open={exportOpen}
        project={activeProject}
        onClose={() => setExportOpen(false)}
        onExported={(format) => {
          updateActive((proj) => ({
            ...proj,
            events: appendEvent(
              proj.events,
              'human:author',
              'EXPORT_GENERATED',
              proj.passport.id,
              `Экспортирован пакет (${format}).`
            ),
          }));
          showToast(`Файл (${format}) сформирован и скачан.`);
        }}
      />
    </div>
  );
}
