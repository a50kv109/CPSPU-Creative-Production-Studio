import React from 'react';
import { ArrowRight } from 'lucide-react';
import { isTaskActionable, validateDag } from '../core/dag';
import {
  CPSPUProjectBundle,
  DomainModuleId,
  StudioView,
  TASK_STATUS_LABELS,
  TaskStatus,
  WORK_TYPE_LABELS,
} from '../core/types';

interface WorkflowViewProps {
  project: CPSPUProjectBundle;
  onUpdateTaskStatus: (taskId: string, status: TaskStatus) => void;
  onNavigate: (view: StudioView) => void;
}

const MODULE_TO_VIEW: Record<DomainModuleId, StudioView> = {
  core: 'brief',
  literary: 'literary',
  music: 'music',
  multimedia: 'music',
  ccl: 'coherence',
  export: 'registry',
};

const MODULE_LABEL: Record<DomainModuleId, string> = {
  core: 'Ядро / Бриф',
  literary: 'Literary Studio',
  music: 'Music Studio',
  multimedia: 'Multimedia',
  ccl: 'CCL',
  export: 'Экспорт',
};

export function WorkflowView({ project, onUpdateTaskStatus, onNavigate }: WorkflowViewProps) {
  const dag = validateDag(project.tasks);
  const byId = new Map(project.tasks.map((t) => [t.task_id, t]));
  const orderedTasks = dag.valid
    ? dag.order.map((id) => byId.get(id)!).filter(Boolean)
    : project.tasks;

  const needsRecheckCount = project.tasks.filter((t) => t.task_status === 'needs_recheck').length;
  const completedCount = project.tasks.filter((t) => t.task_status === 'completed').length;
  const applicableCount = project.tasks.filter((t) => t.task_status !== 'not_applicable').length;

  return (
    <div className="max-w-5xl space-y-8">
      <header className="space-y-2 pb-6 border-b border-hairline">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
          <span>{WORK_TYPE_LABELS[project.passport.work_type]}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            Завершено {completedCount} из {applicableCount}
          </span>
          <span aria-hidden="true">·</span>
          <span>DAG: {dag.valid ? 'ациклический, корректен' : 'есть ошибки'}</span>
          {needsRecheckCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-amber-700 font-medium tabular-nums">
                Перепроверка: {needsRecheckCount}
              </span>
            </>
          )}
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          План работы (TaskPlan DAG)
        </h1>
        <p className="text-sm text-muted max-w-2xl">
          Статусы задач (<code className="font-mono text-xs">TaskStatus</code>) независимы от статуса произведения и версий артефактов. Для инструментальных проектов вокальные и текстовые этапы автоматически переводятся в «Неприменимо».
        </p>
      </header>

      {!dag.valid && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-md text-xs text-red-800 space-y-1">
          <p className="font-semibold">Нарушена структура графа задач:</p>
          {dag.errors.map((err, i) => (
            <p key={i}>{err}</p>
          ))}
        </div>
      )}

      <div className="bg-surface border border-hairline rounded-md overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[700px]">
          <thead>
            <tr className="border-b border-hairline text-xs text-muted font-medium">
              <th className="py-3 px-4 font-medium w-8">#</th>
              <th className="py-3 px-4 font-medium">Задача</th>
              <th className="py-3 px-4 font-medium">Модуль</th>
              <th className="py-3 px-4 font-medium">Зависит от</th>
              <th className="py-3 px-4 font-medium">Статус (TaskStatus)</th>
              <th className="py-3 px-4 font-medium text-right">Открыть</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {orderedTasks.map((task, idx) => {
              const actionable = isTaskActionable(task, project.tasks);
              const isNA = task.task_status === 'not_applicable';
              return (
                <tr
                  key={task.task_id}
                  className={isNA ? 'bg-canvas/70 text-zinc-400' : 'hover:bg-canvas/60 transition-colors'}
                >
                  <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-muted">
                    {String(idx + 1).padStart(2, '0')}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className={`text-sm font-medium ${isNA ? 'text-zinc-500' : 'text-ink'}`}>
                      {task.title}
                    </div>
                    <div className="text-xs text-muted mt-0.5 flex flex-wrap items-center gap-x-2">
                      <span className="font-mono">{task.task_id}</span>
                      {task.notes && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{task.notes}</span>
                        </>
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-muted whitespace-nowrap">
                    {MODULE_LABEL[task.domain_module]}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-muted">
                    {task.depends_on.length > 0 ? task.depends_on.join(', ') : '—'}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="flex flex-col gap-1">
                      <select
                        aria-label={`Изменить статус задачи "${task.title}"`}
                        value={task.task_status}
                        onChange={(e) =>
                          onUpdateTaskStatus(task.task_id, e.target.value as TaskStatus)
                        }
                        className={`text-xs font-medium bg-canvas border border-hairline rounded px-2 py-1 w-fit ${
                          task.task_status === 'completed'
                            ? 'text-emerald-700'
                            : task.task_status === 'needs_recheck'
                            ? 'text-amber-700'
                            : task.task_status === 'blocked'
                            ? 'text-red-700'
                            : task.task_status === 'not_applicable' ||
                              task.task_status === 'skipped'
                            ? 'text-zinc-400'
                            : task.task_status === 'ready' ||
                              task.task_status === 'in_progress'
                            ? 'text-accent'
                            : 'text-muted'
                        }`}
                      >
                        {(Object.keys(TASK_STATUS_LABELS) as TaskStatus[]).map((st) => (
                          <option key={st} value={st} className="text-ink">
                            {TASK_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                      {actionable && task.task_status === 'pending' && (
                        <span className="text-[11px] text-accent">Зависимости готовы</span>
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      disabled={isNA}
                      onClick={() => onNavigate(MODULE_TO_VIEW[task.domain_module])}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-accent hover:bg-accent-soft disabled:text-zinc-300 disabled:hover:bg-transparent rounded-md transition-colors whitespace-nowrap"
                    >
                      Перейти
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
