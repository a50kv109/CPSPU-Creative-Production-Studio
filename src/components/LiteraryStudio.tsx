import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Sparkles } from 'lucide-react';
import { getLatestArtifactsByType } from '../core/artifacts';
import { diffLyricsSections, estimateSyllables, getProsodyAdapter } from '../core/prosody';
import {
  AIStatusInfo,
  ArtifactVersion,
  CPSPUProjectBundle,
  LyricsPayload,
  LyricSection,
  MusicPassportPayload,
  PoeticReviewPayload,
  SECTION_KIND_LABELS,
  SectionKind,
  VocalProfilePayload,
} from '../core/types';
import { requestLyricsDraft, requestPoeticReview } from '../services/aiClient';
import { ArtifactStatusText } from './ui/StatusText';

interface LiteraryStudioProps {
  project: CPSPUProjectBundle;
  aiStatus: AIStatusInfo | null;
  onSaveLyricsRevision: (input: {
    payload: LyricsPayload;
    revisionReason: string;
    changedFragmentRefs: string[];
    executorId: string;
    modelOrService: string;
    markPreviousAs: 'keep' | 'superseded';
  }) => void;
  onSavePoeticReview: (payload: PoeticReviewPayload, executorId: string, modelOrService: string) => void;
}

export function LiteraryStudio({
  project,
  aiStatus,
  onSaveLyricsRevision,
  onSavePoeticReview,
}: LiteraryStudioProps) {
  const isInstrumental = project.passport.work_type === 'instrumental';
  const latestLyrics = getLatestArtifactsByType<LyricsPayload>(project.artifacts, 'lyrics')[0];
  const allLyricsVersions = useMemo(
    () =>
      project.artifacts
        .filter((a) => a.artifact_type === 'lyrics')
        .sort((a, b) => b.version - a.version) as ArtifactVersion<LyricsPayload>[],
    [project.artifacts]
  );
  const latestReview = getLatestArtifactsByType<PoeticReviewPayload>(
    project.artifacts,
    'poetic_review'
  )[0];
  const latestMusic = getLatestArtifactsByType<MusicPassportPayload>(
    project.artifacts,
    'music_passport'
  )[0];
  const latestVocal = getLatestArtifactsByType<VocalProfilePayload>(
    project.artifacts,
    'vocal_profile'
  )[0];

  const [sections, setSections] = useState<LyricSection[]>(
    latestLyrics?.payload.sections ?? []
  );
  const [revisionReason, setRevisionReason] = useState('');
  const [preservePrevAsKeep, setPreservePrevAsKeep] = useState(true);
  const [compareVersion, setCompareVersion] = useState<number | null>(null);
  const [aiInstruction, setAiInstruction] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiNotice, setAiNotice] = useState('');

  useEffect(() => {
    setSections(latestLyrics?.payload.sections ?? []);
    setRevisionReason('');
    setCompareVersion(null);
    setAiError('');
    setAiNotice('');
  }, [project.passport.id, latestLyrics?.version]);

  const adapter = getProsodyAdapter(project.passport.language);
  const deterministicChecks = useMemo(
    () => adapter.runDeterministicChecks(sections),
    [adapter, sections]
  );

  const changedSections = useMemo(
    () => diffLyricsSections(latestLyrics?.payload.sections ?? [], sections),
    [latestLyrics, sections]
  );

  if (isInstrumental) {
    return (
      <div className="max-w-3xl space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Literary Studio</h1>
        <div className="p-6 bg-surface border border-hairline rounded-md space-y-2">
          <p className="text-sm font-medium text-ink">
            Для инструментальной заставки текст и поэтический разбор неприменимы.
          </p>
          <p className="text-xs text-muted">
            Тип проекта «E · Инструментальная заставка» автоматически отключает вокальные и текстовые этапы в TaskPlan DAG. Перейдите в Music Studio для работы над фактурой и драматургией.
          </p>
        </div>
      </div>
    );
  }

  const updateSection = (idx: number, patch: Partial<LyricSection>) => {
    setSections((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const addSection = () => {
    const nextIdx = sections.filter((s) => s.kind === 'verse').length + 1;
    setSections((prev) => [
      ...prev,
      {
        section_id: `verse_${nextIdx}`,
        kind: 'verse',
        label: `Куплет ${nextIdx}`,
        lines: [''],
      },
    ]);
  };

  const removeSection = (idx: number) => {
    setSections((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveVersion = () => {
    if (sections.length === 0) return;
    const refs =
      changedSections.length > 0
        ? changedSections
        : sections.map((s) => s.section_id);
    onSaveLyricsRevision({
      payload: {
        language: project.passport.language,
        sections,
      },
      revisionReason:
        revisionReason.trim() ||
        (refs.length > 0 ? `Правка секций: ${refs.join(', ')}` : 'Обновление текста'),
      changedFragmentRefs: refs,
      executorId: 'human:author',
      modelOrService: 'manual',
      markPreviousAs: preservePrevAsKeep ? 'keep' : 'superseded',
    });
    setRevisionReason('');
  };

  const handleGenerateDraft = async () => {
    if (!aiInstruction.trim()) {
      setAiError('Опишите задачу для ИИ (например: предложи более точный ритм для 2-го куплета).');
      return;
    }
    setAiBusy(true);
    setAiError('');
    setAiNotice('');
    try {
      const existingSectionsText = sections
        .map((s) => `[${s.section_id} | ${s.label}]\n${s.lines.join('\n')}`)
        .join('\n\n');

      const result = await requestLyricsDraft({
        title: project.passport.title,
        language: project.passport.language,
        artisticGoal: project.passport.artistic_goal,
        scene: project.brief.scene,
        emotionalCenter: project.brief.emotional_center,
        narrativePerspective: project.brief.narrative_perspective,
        exclusions: project.brief.exclusions,
        existingSectionsText,
        instruction: aiInstruction.trim(),
        languageGuidelines: adapter.getPromptGuidelines(),
      });

      const changed = diffLyricsSections(sections, result.sections);
      setSections(result.sections);
      onSaveLyricsRevision({
        payload: {
          language: project.passport.language,
          sections: result.sections,
          free_notes: result.notes,
        },
        revisionReason: `Черновик ИИ: ${aiInstruction.trim()}`,
        changedFragmentRefs: changed.length > 0 ? changed : result.sections.map((s) => s.section_id),
        executorId: `ai:${result.provider}`,
        modelOrService: result.model,
        markPreviousAs: 'keep',
      });
      setAiNotice(`Сохранена новая версия от ${result.model}. Предыдущая версия осталась в архиве (keep).`);
      setAiInstruction('');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Ошибка вызова AI-адаптера.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleRunAiReview = async () => {
    if (!latestLyrics) {
      setAiError('Сначала сохраните хотя бы одну версию текста.');
      return;
    }
    setAiBusy(true);
    setAiError('');
    setAiNotice('');
    try {
      const lyricsText = sections
        .map((s) => `[${s.section_id} | ${s.label}]\n${s.lines.join('\n')}`)
        .join('\n\n');
      const musicSummary = latestMusic
        ? `${latestMusic.payload.genre_blend}; темп: ${latestMusic.payload.tempo_bpm_range}; переходы: ${latestMusic.payload.genre_transitions_rationale}`
        : '';
      const vocalSummary = latestVocal
        ? `${latestVocal.payload.profile_name}; подача: ${latestVocal.payload.vocal_delivery_style}`
        : '';

      const res = await requestPoeticReview({
        title: project.passport.title,
        language: project.passport.language,
        languageGuidelines: adapter.getPromptGuidelines(),
        lyricsText,
        musicSummary,
        vocalSummary,
      });

      onSavePoeticReview(
        {
          language: project.passport.language,
          source_status: 'ai_review',
          target_lyrics_ref: {
            artifact_id: latestLyrics.artifact_id,
            version: latestLyrics.version,
          },
          formal_checks: deterministicChecks,
          formal_level_notes: res.formal_level_notes,
          speech_level_notes: res.speech_level_notes,
          artistic_level_notes: res.artistic_level_notes,
          poetic_to_music_fit_notes: res.poetic_to_music_fit_notes,
          reviewer_summary: res.reviewer_summary,
        },
        `ai:${res.provider}`,
        res.model
      );
      setAiNotice(`Poetic Integrity Review сохранён как новый артефакт (${res.model}).`);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Ошибка Poetic Integrity Review.');
    } finally {
      setAiBusy(false);
    }
  };

  const comparedArtifact = compareVersion
    ? allLyricsVersions.find((v) => v.version === compareVersion)
    : null;

  return (
    <div className="max-w-6xl space-y-8">
      <header className="space-y-2 pb-6 border-b border-hairline">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
          <span>{adapter.label}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {latestLyrics ? `v${latestLyrics.version}` : 'нет версий'}
          </span>
          {latestLyrics && (
            <>
              <span aria-hidden="true">·</span>
              <ArtifactStatusText status={latestLyrics.status} />
            </>
          )}
          {changedSections.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-amber-700 font-medium">
                Изменено: {changedSections.join(', ')}
              </span>
            </>
          )}
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Literary Studio</h1>
        <p className="text-xs text-muted max-w-3xl">{adapter.sourceNote}</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-8 items-start">
        <div className="space-y-6">
          <div className="space-y-4">
            {sections.length === 0 && (
              <div className="p-6 bg-surface border border-hairline rounded-md text-sm text-muted">
                Текст ещё не добавлен. Создайте первую секцию или попросите ИИ подготовить черновик справа.
              </div>
            )}
            {sections.map((section, idx) => (
              <article
                key={`${section.section_id}-${idx}`}
                className="bg-surface border border-hairline rounded-md p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-hairline">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      aria-label={`ID секции ${idx + 1}`}
                      value={section.section_id}
                      onChange={(e) =>
                        updateSection(idx, { section_id: e.target.value.replace(/\s+/g, '_') })
                      }
                      className="font-mono text-xs bg-canvas border border-hairline rounded px-2 py-1 w-28 text-ink"
                    />
                    <select
                      aria-label={`Тип секции ${section.label}`}
                      value={section.kind}
                      onChange={(e) => updateSection(idx, { kind: e.target.value as SectionKind })}
                      className="text-xs bg-canvas border border-hairline rounded px-2 py-1 text-ink"
                    >
                      {(Object.keys(SECTION_KIND_LABELS) as SectionKind[]).map((k) => (
                        <option key={k} value={k}>
                          {SECTION_KIND_LABELS[k]}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      aria-label={`Заголовок секции ${idx + 1}`}
                      value={section.label}
                      onChange={(e) => updateSection(idx, { label: e.target.value })}
                      className="text-sm font-medium bg-transparent border-b border-transparent focus:border-hairline px-1 py-0.5 text-ink"
                    />
                  </div>
                  <button
                    type="button"
                    aria-label={`Удалить секцию "${section.label}"`}
                    onClick={() => removeSection(idx)}
                    className="p-1 text-muted hover:text-red-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <textarea
                  rows={Math.max(3, section.lines.length + 1)}
                  aria-label={`Текст секции ${section.label}`}
                  value={section.lines.join('\n')}
                  onChange={(e) =>
                    updateSection(idx, { lines: e.target.value.split('\n') })
                  }
                  className="w-full font-serif text-[16px] leading-relaxed bg-canvas/50 border border-hairline rounded-md p-3 text-ink"
                />

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted font-mono tabular-nums">
                  {section.lines
                    .filter((l) => l.trim().length > 0)
                    .map((line, lIdx) => (
                      <span key={lIdx}>
                        L{lIdx + 1}: {estimateSyllables(line, project.passport.language)} сл.
                      </span>
                    ))}
                </div>

                <input
                  type="text"
                  placeholder="Заметка просодии / точка дыхания"
                  value={section.prosody_notes ?? ''}
                  onChange={(e) => updateSection(idx, { prosody_notes: e.target.value })}
                  className="w-full text-xs bg-transparent border-b border-hairline pb-1.5 text-muted focus:text-ink"
                />
              </article>
            ))}

            <button
              type="button"
              onClick={addSection}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-ink bg-subtle hover:bg-hairline rounded-md transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Добавить секцию
            </button>
          </div>

          <div className="bg-surface border border-hairline rounded-md p-5 space-y-4">
            <h2 className="text-sm font-semibold text-ink">
              Сохранить новую неизменяемую версию ({latestLyrics ? `v${latestLyrics.version} → v${latestLyrics.version + 1}` : 'v1'})
            </h2>
            <p className="text-xs text-muted">
              Предыдущая версия не удаляется. После сохранения ChangeImpact автоматически пометит <code className="font-mono">needs_recheck</code> только связи, затронутые изменёнными секциями ({changedSections.length > 0 ? changedSections.join(', ') : 'без изменений'}).
            </p>
            <div>
              <label htmlFor="rev-reason" className="block text-xs font-medium text-muted mb-1">
                Причина ревизии
              </label>
              <input
                id="rev-reason"
                type="text"
                value={revisionReason}
                onChange={(e) => setRevisionReason(e.target.value)}
                placeholder="Например: сократил строку 3 в куплете 2 ради дыхания"
                className="w-full px-3 py-2 text-sm bg-canvas border border-hairline rounded-md"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-ink">
              <input
                type="checkbox"
                checked={preservePrevAsKeep}
                onChange={(e) => setPreservePrevAsKeep(e.target.checked)}
              />
              Оставить предыдущую версию со статусом «keep» (не переводить в «superseded»)
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleSaveVersion}
                className="px-4 py-2 text-xs font-medium text-white bg-accent hover:bg-accent-hover rounded-md transition-colors whitespace-nowrap"
              >
                Сохранить версию
              </button>
              {allLyricsVersions.length > 1 && (
                <select
                  aria-label="Сравнить с версией"
                  value={compareVersion ?? ''}
                  onChange={(e) =>
                    setCompareVersion(e.target.value ? Number(e.target.value) : null)
                  }
                  className="text-xs bg-canvas border border-hairline rounded-md px-2.5 py-2 text-ink"
                >
                  <option value="">Сравнить с прошлой версией...</option>
                  {allLyricsVersions.map((v) => (
                    <option key={v.version} value={v.version}>
                      v{v.version} · {v.revision_reason ?? 'исходная'}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {comparedArtifact && (
              <div className="pt-4 border-t border-hairline space-y-2">
                <p className="text-xs font-medium text-muted">
                  Снимок версии v{comparedArtifact.version} ({comparedArtifact.revision_reason ?? 'исходная'}):
                </p>
                <div className="p-3 bg-canvas border border-hairline rounded-md font-serif text-sm whitespace-pre-wrap text-ink/90">
                  {comparedArtifact.payload.sections
                    .map((s) => `[${s.label} / ${s.section_id}]\n${s.lines.join('\n')}`)
                    .join('\n\n')}
                </div>
              </div>
            )}
          </div>
        </div>

        <aside className="space-y-6">
          <div className="bg-surface border border-hairline rounded-md p-5 space-y-4">
            <h2 className="text-sm font-semibold text-ink">Poetic Integrity Review</h2>
            <p className="text-xs text-muted">
              Без сводного числового балла. Детерминированные факты отделены от речевого и художественного разбора.
            </p>

            <div className="space-y-3 pt-1">
              <h3 className="text-xs font-medium text-muted">
                Формальный уровень (встроенные правила)
              </h3>
              <ul className="divide-y divide-hairline border-t border-b border-hairline">
                {deterministicChecks.map((check) => (
                  <li key={check.section_id} className="py-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-ink">{check.label}</span>
                      <span className="font-mono text-muted tabular-nums">
                        {check.syllable_counts.join(' / ')} сл.
                      </span>
                    </div>
                    {check.notes.map((n, i) => (
                      <p key={i} className="text-xs text-muted leading-relaxed">
                        {n}
                      </p>
                    ))}
                  </li>
                ))}
              </ul>
            </div>

            {latestReview && (
              <div className="space-y-3 pt-3 border-t border-hairline text-xs">
                <div className="flex items-center justify-between text-muted">
                  <span>Последний AI-разбор</span>
                  <span className="font-mono tabular-nums">
                    v{latestReview.version} · {latestReview.provenance.model_or_service}
                  </span>
                </div>
                <div className="space-y-1">
                  <p className="font-medium text-ink">Формальный уровень</p>
                  <p className="text-muted leading-relaxed">{latestReview.payload.formal_level_notes}</p>
                </div>
                <div className="space-y-1">
                  <p className="font-medium text-ink">Речевой уровень и естественность</p>
                  <p className="text-muted leading-relaxed">{latestReview.payload.speech_level_notes}</p>
                </div>
                <div className="space-y-1">
                  <p className="font-medium text-ink">Художественный уровень</p>
                  <p className="text-muted leading-relaxed">{latestReview.payload.artistic_level_notes}</p>
                </div>
                <div className="space-y-1">
                  <p className="font-medium text-ink">Poetic-to-Music Fit</p>
                  <p className="text-muted leading-relaxed">{latestReview.payload.poetic_to_music_fit_notes}</p>
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={aiBusy}
              onClick={handleRunAiReview}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-ink bg-subtle hover:bg-hairline disabled:opacity-50 rounded-md transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {aiBusy ? 'Выполняется разбор...' : 'Запустить AI Poetic Review'}
            </button>
          </div>

          <div className="bg-surface border border-hairline rounded-md p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink">Черновик или правка с ИИ</h2>
              <span className="font-mono text-[11px] text-muted">
                {aiStatus?.available ? aiStatus.model : 'сервер не готов'}
              </span>
            </div>
            <textarea
              rows={3}
              value={aiInstruction}
              onChange={(e) => setAiInstruction(e.target.value)}
              placeholder="Опишите правку, например: «Перепиши verse_2, сохранив смысл билета, но сделай строки ровнее для дыхания»"
              className="w-full px-3 py-2 text-xs bg-canvas border border-hairline rounded-md text-ink"
            />
            {aiStatus && !aiStatus.available && aiStatus.reason && (
              <p className="text-xs text-muted">{aiStatus.reason}</p>
            )}
            {aiError && <p className="text-xs text-red-700">{aiError}</p>}
            {aiNotice && <p className="text-xs text-emerald-700">{aiNotice}</p>}
            <button
              type="button"
              disabled={aiBusy}
              onClick={handleGenerateDraft}
              className="w-full px-4 py-2 text-xs font-medium text-white bg-accent hover:bg-accent-hover disabled:opacity-50 rounded-md transition-colors"
            >
              {aiBusy ? 'Генерация...' : 'Создать новую версию с ИИ'}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
