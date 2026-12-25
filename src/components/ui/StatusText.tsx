import React from 'react';
import {
  ARTIFACT_STATUS_LABELS,
  ArtifactStatus,
  COHERENCE_STATUS_LABELS,
  CoherenceCheckStatus,
  PROJECT_STATUS_LABELS,
  ProjectStatus,
  TASK_STATUS_LABELS,
  TaskStatus,
} from '../../core/types';

/**
 * Zero-pill semantic status labels.
 * Color is always paired with explicit text; never uses rounded capsules or decorative dots.
 */
const PROJECT_TONE: Record<ProjectStatus, string> = {
  draft: 'text-muted',
  in_progress: 'text-accent',
  audio_pending: 'text-amber-700',
  in_review: 'text-amber-700',
  approved: 'text-emerald-700',
  archived: 'text-zinc-500',
};

const TASK_TONE: Record<TaskStatus, string> = {
  pending: 'text-muted',
  ready: 'text-accent',
  in_progress: 'text-accent',
  needs_recheck: 'text-amber-700',
  blocked: 'text-red-700',
  completed: 'text-emerald-700',
  skipped: 'text-zinc-500',
  not_applicable: 'text-zinc-400',
};

const ARTIFACT_TONE: Record<ArtifactStatus, string> = {
  draft: 'text-muted',
  keep: 'text-accent',
  approved: 'text-emerald-700',
  superseded: 'text-zinc-400 line-through decoration-zinc-300',
};

const COHERENCE_TONE: Record<CoherenceCheckStatus, string> = {
  unverified: 'text-muted',
  verified: 'text-emerald-700',
  needs_recheck: 'text-amber-700',
  tension_accepted: 'text-accent',
  flagged: 'text-red-700',
};

export function ProjectStatusText({ status }: { status: ProjectStatus }) {
  return (
    <span className={`text-xs font-medium whitespace-nowrap ${PROJECT_TONE[status]}`}>
      {PROJECT_STATUS_LABELS[status]}
    </span>
  );
}

export function TaskStatusText({ status }: { status: TaskStatus }) {
  return (
    <span className={`text-xs font-medium whitespace-nowrap ${TASK_TONE[status]}`}>
      {TASK_STATUS_LABELS[status]}
    </span>
  );
}

export function ArtifactStatusText({ status }: { status: ArtifactStatus }) {
  return (
    <span className={`text-xs font-medium whitespace-nowrap ${ARTIFACT_TONE[status]}`}>
      {ARTIFACT_STATUS_LABELS[status]}
    </span>
  );
}

export function CoherenceStatusText({ status }: { status: CoherenceCheckStatus }) {
  return (
    <span className={`text-xs font-medium whitespace-nowrap ${COHERENCE_TONE[status]}`}>
      {COHERENCE_STATUS_LABELS[status]}
    </span>
  );
}
