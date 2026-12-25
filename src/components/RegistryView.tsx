import React, { useState } from 'react';
import {
  ARTIFACT_STATUS_LABELS,
  ArtifactStatus,
  CPSPUProjectBundle,
} from '../core/types';

interface RegistryViewProps {
  project: CPSPUProjectBundle;
  onUpdateArtifactStatus: (artifactId: string, version: number, status: ArtifactStatus) => void;
  onOpenExport: () => void;
}

export function RegistryView({
  project,
  onUpdateArtifactStatus,
  onOpenExport,
}: RegistryViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | ArtifactStatus>('all');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const sortedArtifacts = [...project.artifacts].sort((a, b) => {
    const timeDiff = b.provenance.created_at.localeCompare(a.provenance.created_at);
    return timeDiff !== 0 ? timeDiff : b.version - a.version;
  });

  const filtered =
    statusFilter === 'all'
      ? sortedArtifacts
      : sortedArtifacts.filter((a) => a.status === statusFilter);

  const selectedArtifact = selectedKey
    ? project.artifacts.find((a) => `${a.artifact_id}@v${a.version}` === selectedKey)
    : undefined;

  return (
    <div className="max-w-6xl space-y-10">
      <header className="space-y-2 pb-6 border-b border-hairline flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-x-2.5 text-xs text-muted tabular-nums">
            <span>Всего версий: {project.artifacts.length}</span>
            <span aria-hidden="true">·</span>
            <span>Событий в журнале: {project.events.length}</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Artifact Registry & Review
          </h1>
          <p className="text-sm text-muted max-w-2xl">
            Неизменяемый реестр версий артефактов, происхождение (<code className="font-mono text-xs">ArtifactProvenance</code>), утверждение человеком и append-only журнал <code className="font-mono text-xs">EventLog</code>.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenExport}
          className="px-4 py-2 text-xs font-medium text-white bg-accent hover:bg-accent-hover rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          Экспорт пакета
        </button>
      </header>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-ink">01. Реестр версий артефактов</h2>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-subtle rounded-lg">
            {(
              [
                ['all', 'Все'],
                ['draft', 'Черновики'],
                ['keep', 'Keep'],
                ['approved', 'Утверждённые'],
                ['superseded', 'Замещённые'],
              ] as Array<['all' | ArtifactStatus, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === key ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-surface border border-hairline rounded-md overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[720px]">
            <thead>
              <tr className="border-b border-hairline text-xs text-muted">
                <th className="py-2.5 px-4 font-medium">Артефакт</th>
                <th className="py-2.5 px-4 font-medium">Версия</th>
                <th className="py-2.5 px-4 font-medium">Происхождение</th>
                <th className="py-2.5 px-4 font-medium">Статус (ArtifactStatus)</th>
                <th className="py-2.5 px-4 font-medium text-right">Инспектор</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 px-4 text-xs text-muted">
                    Версий с выбранным фильтром не найдено.
                  </td>
                </tr>
              )}
              {filtered.map((art) => {
                const key = `${art.artifact_id}@v${art.version}`;
                return (
                  <tr key={key} className="hover:bg-canvas/50 transition-colors">
                    <td className="py-3 px-4">
                      <div className="text-sm font-medium text-ink">{art.title}</div>
                      <div className="text-xs text-muted mt-0.5 flex flex-wrap items-center gap-x-2">
                        <span className="font-mono">{art.artifact_type}</span>
                        {art.revision_reason && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{art.revision_reason}</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-ink whitespace-nowrap">
                      v{art.version}
                      {art.parent_version ? ` ← v${art.parent_version}` : ''}
                    </td>
                    <td className="py-3 px-4 text-xs text-muted">
                      <div>{art.provenance.executor_id}</div>
                      <div className="font-mono">{art.provenance.model_or_service}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <select
                        aria-label={`Статус версии ${art.title} v${art.version}`}
                        value={art.status}
                        onChange={(e) =>
                          onUpdateArtifactStatus(
                            art.artifact_id,
                            art.version,
                            e.target.value as ArtifactStatus
                          )
                        }
                        className={`text-xs font-medium bg-canvas border border-hairline rounded px-2 py-1 w-fit ${
                          art.status === 'approved'
                            ? 'text-emerald-700'
                            : art.status === 'keep'
                            ? 'text-accent'
                            : art.status === 'superseded'
                            ? 'text-zinc-400'
                            : 'text-muted'
                        }`}
                      >
                        {(Object.keys(ARTIFACT_STATUS_LABELS) as ArtifactStatus[]).map((st) => (
                          <option key={st} value={st} className="text-ink">
                            {ARTIFACT_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedKey(selectedKey === key ? null : key)}
                        className="text-xs font-medium text-accent hover:underline"
                      >
                        {selectedKey === key ? 'Скрыть' : 'Детали'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {selectedArtifact && (
          <div className="bg-surface border border-hairline rounded-md p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs text-muted">
              <span className="font-mono text-ink">
                {selectedArtifact.artifact_id}@v{selectedArtifact.version}
              </span>
              <span className="font-mono tabular-nums">
                {new Date(selectedArtifact.provenance.created_at).toLocaleString('ru-RU')}
              </span>
            </div>
            {selectedArtifact.changed_fragment_refs &&
              selectedArtifact.changed_fragment_refs.length > 0 && (
                <p className="text-xs text-muted">
                  Изменённые фрагменты:{' '}
                  <span className="font-mono text-ink">
                    {selectedArtifact.changed_fragment_refs.join(', ')}
                  </span>
                </p>
              )}
            <pre className="p-3 bg-canvas border border-hairline rounded-md text-xs font-mono overflow-auto max-h-72 text-ink">
              {JSON.stringify(selectedArtifact.payload, null, 2)}
            </pre>
          </div>
        )}
      </section>

      <section className="space-y-4 pt-8 border-t border-hairline">
        <h2 className="text-base font-semibold text-ink">02. Журнал событий (EventLog)</h2>
        <div className="divide-y divide-hairline border border-hairline bg-surface rounded-md">
          {project.events.slice(0, 30).map((evt) => (
            <div
              key={evt.event_id}
              className="py-2.5 px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
            >
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-mono text-muted">{evt.event_type}</span>
                <span aria-hidden="true">·</span>
                <span className="text-ink">{evt.summary}</span>
              </div>
              <span className="font-mono text-muted tabular-nums whitespace-nowrap shrink-0">
                {new Date(evt.timestamp).toLocaleString('ru-RU')}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
