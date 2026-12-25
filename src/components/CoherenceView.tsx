import React, { useState } from 'react';
import { Plus, Sparkles } from 'lucide-react';
import { getLatestArtifactsByType } from '../core/artifacts';
import { validateCoherenceFinding } from '../core/ccl';
import {
  AIStatusInfo,
  CoherenceAnchor,
  CoherenceCheckStatus,
  CoherenceFinding,
  CoherenceLink,
  CoherenceRelationType,
  CPSPUProjectBundle,
  LyricsPayload,
  MusicPassportPayload,
  RELATION_TYPE_LABELS,
  VocalProfilePayload,
} from '../core/types';
import { requestCoherenceReview } from '../services/aiClient';

interface CoherenceViewProps {
  project: CPSPUProjectBundle;
  aiStatus: AIStatusInfo | null;
  onAddAnchor: (title: string, statement: string) => void;
  onSupersedeAnchor: (anchorId: string, statement: string, reason: string) => void;
  onAddLink: (input: Omit<CoherenceLink, 'link_id' | 'check_status'>) => void;
  onUpdateLinkStatus: (linkId: string, status: CoherenceCheckStatus) => void;
  onAddFinding: (input: Omit<CoherenceFinding, 'finding_id' | 'created_at'>) => void;
  onUpdateFindingResolution: (
    findingId: string,
    status: CoherenceFinding['resolution_status']
  ) => void;
}

export function CoherenceView({
  project,
  aiStatus,
  onAddAnchor,
  onSupersedeAnchor,
  onAddLink,
  onUpdateLinkStatus,
  onAddFinding,
  onUpdateFindingResolution,
}: CoherenceViewProps) {
  const [anchorTitle, setAnchorTitle] = useState('');
  const [anchorStatement, setAnchorStatement] = useState('');
  const [supersedingId, setSupersedingId] = useState<string | null>(null);
  const [supersedeStatement, setSupersedeStatement] = useState('');
  const [supersedeReason, setSupersedeReason] = useState('');

  const [linkTitle, setLinkTitle] = useState('');
  const [sourceArtifactId, setSourceArtifactId] = useState('');
  const [sourceFragmentRef, setSourceFragmentRef] = useState('');
  const [targetArtifactId, setTargetArtifactId] = useState('');
  const [targetFragmentRef, setTargetFragmentRef] = useState('');
  const [relationType, setRelationType] = useState<CoherenceRelationType>('prosody_to_music');

  const [findingLevel, setFindingLevel] = useState<CoherenceFinding['level']>('local');
  const [findingSeverity, setFindingSeverity] = useState<CoherenceFinding['severity']>('note');
  const [findingMessage, setFindingMessage] = useState('');
  const [findingTension, setFindingTension] = useState(false);
  const [findingRationale, setFindingRationale] = useState('');
  const [findingError, setFindingError] = useState('');

  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiSummary, setAiSummary] = useState('');

  const uniqueArtifacts = Array.from(
    new Map(project.artifacts.map((a) => [a.artifact_id, a])).values()
  );

  React.useEffect(() => {
    setSourceArtifactId(uniqueArtifacts[0]?.artifact_id ?? '');
    setTargetArtifactId(
      uniqueArtifacts[1]?.artifact_id ?? uniqueArtifacts[0]?.artifact_id ?? ''
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.passport.id, project.artifacts.length]);

  const activeAnchors = project.anchors.filter((a) => a.status === 'active');
  const supersededAnchors = project.anchors.filter((a) => a.status === 'superseded');
  const needsRecheckLinks = project.links.filter((l) => l.check_status === 'needs_recheck').length;
  const verifiedLinks = project.links.filter(
    (l) => l.check_status === 'verified' || l.check_status === 'tension_accepted'
  ).length;

  const handleCreateAnchor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!anchorTitle.trim() || !anchorStatement.trim()) return;
    onAddAnchor(anchorTitle.trim(), anchorStatement.trim());
    setAnchorTitle('');
    setAnchorStatement('');
  };

  const handleSupersedeSubmit = (prev: CoherenceAnchor) => {
    if (!supersedeStatement.trim() || !supersedeReason.trim()) return;
    onSupersedeAnchor(prev.anchor_id, supersedeStatement.trim(), supersedeReason.trim());
    setSupersedingId(null);
    setSupersedeStatement('');
    setSupersedeReason('');
  };

  const handleCreateLink = (e: React.FormEvent) => {
    e.preventDefault();
    const src = sourceArtifactId || uniqueArtifacts[0]?.artifact_id || '';
    const dst = targetArtifactId || uniqueArtifacts[1]?.artifact_id || src;
    if (!linkTitle.trim() || !src || !dst) return;
    onAddLink({
      title: linkTitle.trim(),
      source_artifact_id: src,
      source_fragment_ref: sourceFragmentRef.trim() || undefined,
      target_artifact_id: dst,
      target_fragment_ref: targetFragmentRef.trim() || undefined,
      relation_type: relationType,
      check_mode: 'human',
    });
    setLinkTitle('');
    setSourceFragmentRef('');
    setTargetFragmentRef('');
  };

  const handleCreateFinding = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateCoherenceFinding({
      message: findingMessage,
      intentional_tension: findingTension,
      tension_rationale: findingRationale,
    });
    if (!validation.valid) {
      setFindingError(validation.error ?? 'Проверьте поля замечания.');
      return;
    }
    onAddFinding({
      level: findingLevel,
      severity: findingSeverity,
      message: findingMessage.trim(),
      affected_refs: [],
      intentional_tension: findingTension,
      tension_rationale: findingTension ? findingRationale.trim() : undefined,
      resolution_status: findingTension ? 'accepted' : 'open',
    });
    setFindingMessage('');
    setFindingTension(false);
    setFindingRationale('');
    setFindingError('');
  };

  const handleAiCoherenceCheck = async () => {
    setAiBusy(true);
    setAiError('');
    setAiSummary('');
    try {
      const latestLyrics = getLatestArtifactsByType<LyricsPayload>(project.artifacts, 'lyrics')[0];
      const latestMusic = getLatestArtifactsByType<MusicPassportPayload>(
        project.artifacts,
        'music_passport'
      )[0];
      const latestVocal = getLatestArtifactsByType<VocalProfilePayload>(
        project.artifacts,
        'vocal_profile'
      )[0];

      const res = await requestCoherenceReview({
        title: project.passport.title,
        workType: project.passport.work_type,
        anchorsText: activeAnchors.map((a) => `- ${a.title}: ${a.statement}`).join('\n'),
        linksText: project.links
          .map(
            (l) =>
              `- ${l.title} (${l.source_artifact_id}${l.source_fragment_ref ? ':' + l.source_fragment_ref : ''} -> ${l.target_artifact_id})`
          )
          .join('\n'),
        lyricsText: latestLyrics
          ? latestLyrics.payload.sections
              .map((s) => `[${s.section_id}] ${s.lines.join(' / ')}`)
              .join('\n')
          : '',
        musicSummary: latestMusic
          ? `${latestMusic.payload.genre_blend}; ${latestMusic.payload.tempo_bpm_range}; ${latestMusic.payload.genre_transitions_rationale}`
          : '',
        vocalSummary: latestVocal
          ? `${latestVocal.payload.profile_name}; ${latestVocal.payload.vocal_delivery_style}`
          : '',
      });

      res.findings.forEach((f) => {
        onAddFinding({
          level: f.level,
          severity: f.severity,
          message: f.message,
          affected_refs: f.affected_refs,
          intentional_tension: false,
          resolution_status: 'open',
        });
      });
      setAiSummary(`Добавлено качественных наблюдений: ${res.findings.length}. ${res.summary}`);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Ошибка проверки связности.');
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div className="max-w-5xl space-y-10">
      <header className="space-y-2 pb-6 border-b border-hairline">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
          <span className="tabular-nums">Активных якорей: {activeAnchors.length}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">Подтверждённых связей: {verifiedLinks}</span>
          <span aria-hidden="true">·</span>
          <span
            className={`tabular-nums ${needsRecheckLinks > 0 ? 'text-amber-700 font-medium' : ''}`}
          >
            Нужна перепроверка: {needsRecheckLinks}
          </span>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          Creative Coherence Layer (CCL)
        </h1>
        <p className="text-sm text-muted max-w-2xl">
          Управляет якорями, связями и качественными находками без «магического балла». При правке отдельной секции <code className="font-mono text-xs">ChangeImpact</code> помечает <code className="font-mono text-xs">needs_recheck</code> только затронутые связи.
        </p>
      </header>

      {/* 01. Anchors */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-ink">01. Якоря связности (CoherenceAnchor)</h2>
        <div className="divide-y divide-hairline border border-hairline bg-surface rounded-md">
          {activeAnchors.length === 0 && (
            <p className="p-4 text-xs text-muted">Активных якорей пока нет.</p>
          )}
          {activeAnchors.map((anc) => (
            <div key={anc.anchor_id} className="p-4 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-muted mb-0.5">
                    <span className="font-mono tabular-nums">v{anc.version}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-700 font-medium">Активный</span>
                  </div>
                  <h3 className="text-sm font-medium text-ink">{anc.title}</h3>
                  <p className="text-xs text-muted mt-1 leading-relaxed">{anc.statement}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSupersedingId(anc.anchor_id);
                    setSupersedeStatement(anc.statement);
                    setSupersedeReason('');
                  }}
                  className="text-xs font-medium text-accent hover:underline whitespace-nowrap shrink-0 self-start"
                >
                  Пересмотреть
                </button>
              </div>
              {supersedingId === anc.anchor_id && (
                <div className="pt-3 mt-2 border-t border-hairline space-y-2.5">
                  <textarea
                    rows={2}
                    value={supersedeStatement}
                    onChange={(e) => setSupersedeStatement(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-canvas border border-hairline rounded-md"
                  />
                  <input
                    type="text"
                    value={supersedeReason}
                    onChange={(e) => setSupersedeReason(e.target.value)}
                    placeholder="Причина пересмотра якоря (обязательно)"
                    className="w-full px-3 py-1.5 text-xs bg-canvas border border-hairline rounded-md"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleSupersedeSubmit(anc)}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-accent rounded-md"
                    >
                      Создать v{anc.version + 1}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSupersedingId(null)}
                      className="px-3 py-1.5 text-xs text-muted"
                    >
                      Отмена
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {supersededAnchors.length > 0 && (
          <details className="text-xs text-muted">
            <summary className="cursor-pointer hover:text-ink">
              История замещённых якорей ({supersededAnchors.length})
            </summary>
            <ul className="mt-2 space-y-1.5 pl-4 border-t border-hairline pt-2">
              {supersededAnchors.map((a) => (
                <li key={a.anchor_id}>
                  <span className="font-mono">v{a.version}</span> · {a.title}: {a.statement}
                </li>
              ))}
            </ul>
          </details>
        )}

        <form
          onSubmit={handleCreateAnchor}
          className="grid grid-cols-1 md:grid-cols-[1fr_1.6fr_auto] gap-2.5"
        >
          <input
            type="text"
            value={anchorTitle}
            onChange={(e) => setAnchorTitle(e.target.value)}
            placeholder="Название нового якоря"
            className="px-3 py-2 text-xs bg-surface border border-hairline rounded-md"
          />
          <input
            type="text"
            value={anchorStatement}
            onChange={(e) => setAnchorStatement(e.target.value)}
            placeholder="Ключевое художественное решение, которое нельзя терять"
            className="px-3 py-2 text-xs bg-surface border border-hairline rounded-md"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 px-4 py-2 text-xs font-medium text-ink bg-subtle hover:bg-hairline rounded-md whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Якорь
          </button>
        </form>
      </section>

      {/* 02. Coherence Links */}
      <section className="space-y-4 pt-8 border-t border-hairline">
        <h2 className="text-base font-semibold text-ink">
          02. Связи артефактов и фрагментов (CoherenceLink)
        </h2>
        <div className="bg-surface border border-hairline rounded-md overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[660px]">
            <thead>
              <tr className="border-b border-hairline text-xs text-muted">
                <th className="py-2.5 px-4 font-medium">Связь</th>
                <th className="py-2.5 px-4 font-medium">Тип</th>
                <th className="py-2.5 px-4 font-medium">Источник → Цель</th>
                <th className="py-2.5 px-4 font-medium">Статус</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {project.links.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-5 px-4 text-xs text-muted">
                    Связи пока не созданы.
                  </td>
                </tr>
              )}
              {project.links.map((link) => (
                <tr key={link.link_id} className="hover:bg-canvas/50 transition-colors">
                  <td className="py-3 px-4">
                    <div className="text-sm font-medium text-ink">{link.title}</div>
                    {link.note && <div className="text-xs text-muted mt-0.5">{link.note}</div>}
                  </td>
                  <td className="py-3 px-4 text-xs text-muted whitespace-nowrap">
                    {RELATION_TYPE_LABELS[link.relation_type]}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-muted">
                    {link.source_artifact_id}
                    {link.source_fragment_ref ? `:${link.source_fragment_ref}` : ''} →{' '}
                    {link.target_artifact_id}
                    {link.target_fragment_ref ? `:${link.target_fragment_ref}` : ''}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <select
                      aria-label={`Статус связи "${link.title}"`}
                      value={link.check_status}
                      onChange={(e) =>
                        onUpdateLinkStatus(
                          link.link_id,
                          e.target.value as CoherenceCheckStatus
                        )
                      }
                      className={`text-xs font-medium bg-canvas border border-hairline rounded px-2 py-1 w-fit ${
                        link.check_status === 'verified'
                          ? 'text-emerald-700'
                          : link.check_status === 'needs_recheck'
                          ? 'text-amber-700'
                          : link.check_status === 'tension_accepted'
                          ? 'text-accent'
                          : link.check_status === 'flagged'
                          ? 'text-red-700'
                          : 'text-muted'
                      }`}
                    >
                      <option value="unverified" className="text-ink">Не проверено</option>
                      <option value="verified" className="text-ink">Подтверждено</option>
                      <option value="needs_recheck" className="text-ink">Нужна перепроверка</option>
                      <option value="tension_accepted" className="text-ink">Контраст принят</option>
                      <option value="flagged" className="text-ink">Есть замечание</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form onSubmit={handleCreateLink} className="bg-surface border border-hairline rounded-md p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              value={linkTitle}
              onChange={(e) => setLinkTitle(e.target.value)}
              placeholder="Название связи"
              className="px-3 py-1.5 text-xs bg-canvas border border-hairline rounded-md"
            />
            <select
              value={relationType}
              onChange={(e) => setRelationType(e.target.value as CoherenceRelationType)}
              className="px-3 py-1.5 text-xs bg-canvas border border-hairline rounded-md"
            >
              {(Object.keys(RELATION_TYPE_LABELS) as CoherenceRelationType[]).map((rt) => (
                <option key={rt} value={rt}>
                  {RELATION_TYPE_LABELS[rt]}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-[1fr_110px] gap-2">
              <select
                value={sourceArtifactId}
                onChange={(e) => setSourceArtifactId(e.target.value)}
                className="px-2.5 py-1.5 text-xs bg-canvas border border-hairline rounded-md"
              >
                {uniqueArtifacts.map((a) => (
                  <option key={a.artifact_id} value={a.artifact_id}>
                    {a.title}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={sourceFragmentRef}
                onChange={(e) => setSourceFragmentRef(e.target.value)}
                placeholder="verse_2"
                className="font-mono px-2.5 py-1.5 text-xs bg-canvas border border-hairline rounded-md"
              />
            </div>
            <div className="grid grid-cols-[1fr_110px] gap-2">
              <select
                value={targetArtifactId}
                onChange={(e) => setTargetArtifactId(e.target.value)}
                className="px-2.5 py-1.5 text-xs bg-canvas border border-hairline rounded-md"
              >
                {uniqueArtifacts.map((a) => (
                  <option key={a.artifact_id} value={a.artifact_id}>
                    {a.title}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={targetFragmentRef}
                onChange={(e) => setTargetFragmentRef(e.target.value)}
                placeholder="seg_1"
                className="font-mono px-2.5 py-1.5 text-xs bg-canvas border border-hairline rounded-md"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={uniqueArtifacts.length === 0}
            className="px-4 py-1.5 text-xs font-medium text-ink bg-subtle hover:bg-hairline rounded-md whitespace-nowrap"
          >
            Добавить связь
          </button>
        </form>
      </section>

      {/* 03. Findings & intentional_tension */}
      <section className="space-y-4 pt-8 border-t border-hairline">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-ink">
            03. Качественные находки и намеренные контрасты
          </h2>
          <button
            type="button"
            disabled={aiBusy}
            onClick={handleAiCoherenceCheck}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-ink bg-subtle hover:bg-hairline disabled:opacity-50 rounded-md whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {aiBusy ? 'Анализ...' : 'AI-проверка связности'}
          </button>
        </div>

        {aiStatus && !aiStatus.available && aiStatus.reason && (
          <p className="text-xs text-muted">{aiStatus.reason}</p>
        )}
        {aiError && <p className="text-xs text-red-700">{aiError}</p>}
        {aiSummary && <p className="text-xs text-emerald-700">{aiSummary}</p>}

        <div className="divide-y divide-hairline border border-hairline bg-surface rounded-md">
          {project.findings.length === 0 && (
            <p className="p-4 text-xs text-muted">Замечаний пока нет.</p>
          )}
          {project.findings.map((f) => (
            <div key={f.finding_id} className="p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <div className="flex items-center gap-2">
                  <span>{f.level}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      f.intentional_tension
                        ? 'text-accent font-medium'
                        : f.severity === 'conflict'
                        ? 'text-red-700 font-medium'
                        : f.severity === 'attention'
                        ? 'text-amber-700 font-medium'
                        : 'text-muted'
                    }
                  >
                    {f.intentional_tension ? 'intentional_tension (намеренный контраст)' : f.severity}
                  </span>
                </div>
                <select
                  aria-label="Статус находки"
                  value={f.resolution_status}
                  onChange={(e) =>
                    onUpdateFindingResolution(
                      f.finding_id,
                      e.target.value as CoherenceFinding['resolution_status']
                    )
                  }
                  className="text-xs bg-canvas border border-hairline rounded px-2 py-1 text-ink"
                >
                  <option value="open">Открыто</option>
                  <option value="accepted">Принято</option>
                  <option value="resolved">Исправлено</option>
                </select>
              </div>
              <p className="text-sm text-ink leading-relaxed">{f.message}</p>
              {f.tension_rationale && (
                <p className="text-xs text-muted">
                  <span className="font-medium text-ink">Обоснование контраста:</span>{' '}
                  {f.tension_rationale}
                </p>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={handleCreateFinding} className="bg-surface border border-hairline rounded-md p-4 space-y-3">
          <h3 className="text-xs font-medium text-muted">Зафиксировать наблюдение</h3>
          <div className="grid grid-cols-2 gap-3 max-w-md">
            <select
              value={findingLevel}
              onChange={(e) => setFindingLevel(e.target.value as CoherenceFinding['level'])}
              className="px-2.5 py-1.5 text-xs bg-canvas border border-hairline rounded-md"
            >
              <option value="local">Локальный уровень</option>
              <option value="cross_component">Межкомпонентный</option>
              <option value="global">Глобальный</option>
            </select>
            <select
              value={findingSeverity}
              onChange={(e) => setFindingSeverity(e.target.value as CoherenceFinding['severity'])}
              className="px-2.5 py-1.5 text-xs bg-canvas border border-hairline rounded-md"
            >
              <option value="note">note (заметка)</option>
              <option value="attention">attention (внимание)</option>
              <option value="conflict">conflict (конфликт)</option>
            </select>
          </div>
          <textarea
            rows={2}
            value={findingMessage}
            onChange={(e) => {
              setFindingMessage(e.target.value);
              if (findingError) setFindingError('');
            }}
            placeholder="Опишите наблюдение или художественное напряжение"
            className="w-full px-3 py-2 text-xs bg-canvas border border-hairline rounded-md"
          />
          <label className="flex items-center gap-2 text-xs text-ink">
            <input
              type="checkbox"
              checked={findingTension}
              onChange={(e) => {
                setFindingTension(e.target.checked);
                if (findingError) setFindingError('');
              }}
            />
            Пометить как намеренный контраст (<code className="font-mono">intentional_tension</code>)
          </label>
          {findingTension && (
            <input
              type="text"
              value={findingRationale}
              onChange={(e) => {
                setFindingRationale(e.target.value);
                if (findingError) setFindingError('');
              }}
              placeholder="Обязательное обоснование (tension_rationale)"
              className="w-full px-3 py-1.5 text-xs bg-canvas border border-hairline rounded-md"
            />
          )}
          {findingError && <p className="text-xs text-red-700">{findingError}</p>}
          <button
            type="submit"
            className="px-4 py-1.5 text-xs font-medium text-white bg-accent hover:bg-accent-hover rounded-md whitespace-nowrap"
          >
            Добавить находку
          </button>
        </form>
      </section>
    </div>
  );
}
