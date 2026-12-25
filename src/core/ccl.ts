import { makeId } from './artifacts';
import {
  ArtifactRef,
  CoherenceAnchor,
  CoherenceFinding,
  CoherenceLink,
  TaskNode,
} from './types';

export interface ChangeImpactResult {
  links: CoherenceLink[];
  tasks: TaskNode[];
  affectedLinkIds: string[];
  affectedTaskIds: string[];
  unaffectedVerifiedLinkCount: number;
}

/**
 * Propagates ChangeImpact ONLY to links and tasks affected by the modified artifact
 * and (when provided) the modified fragment_refs (e.g. ['verse_2']).
 * Unrelated verified links and anchors remain untouched.
 */
export function propagateChangeImpact(
  links: CoherenceLink[],
  tasks: TaskNode[],
  changedArtifactId: string,
  changedFragmentRefs: string[] = []
): ChangeImpactResult {
  const fragmentSet = new Set(changedFragmentRefs.filter(Boolean));
  const affectedLinkIds: string[] = [];
  const affectedTaskIdSet = new Set<string>();
  let unaffectedVerifiedLinkCount = 0;

  const updatedLinks = links.map((link) => {
    const matchesSource = link.source_artifact_id === changedArtifactId;
    const matchesTarget = link.target_artifact_id === changedArtifactId;

    if (!matchesSource && !matchesTarget) {
      if (link.check_status === 'verified' || link.check_status === 'tension_accepted') {
        unaffectedVerifiedLinkCount += 1;
      }
      return link;
    }

    // Fragment-scoped matching: if the link targets a specific fragment AND the change
    // specifies fragment refs, only invalidate if they intersect.
    let fragmentHit = false;
    if (fragmentSet.size === 0) {
      fragmentHit = true;
    } else {
      const relevantRef = matchesSource ? link.source_fragment_ref : link.target_fragment_ref;
      // Global links (without a specific fragment ref) are affected by artifact changes.
      if (!relevantRef || fragmentSet.has(relevantRef)) {
        fragmentHit = true;
      }
    }

    if (!fragmentHit) {
      if (link.check_status === 'verified' || link.check_status === 'tension_accepted') {
        unaffectedVerifiedLinkCount += 1;
      }
      return link;
    }

    affectedLinkIds.push(link.link_id);
    if (link.linked_task_id) {
      affectedTaskIdSet.add(link.linked_task_id);
    }

    return {
      ...link,
      check_status: 'needs_recheck' as const,
    };
  });

  const updatedTasks = tasks.map((task) => {
    if (affectedTaskIdSet.has(task.task_id) && task.task_status !== 'not_applicable') {
      return {
        ...task,
        task_status: 'needs_recheck' as const,
      };
    }
    return task;
  });

  return {
    links: updatedLinks,
    tasks: updatedTasks,
    affectedLinkIds,
    affectedTaskIds: [...affectedTaskIdSet],
    unaffectedVerifiedLinkCount,
  };
}

/**
 * Supersedes an active CoherenceAnchor without deleting its previous version.
 */
export function supersedeAnchor(
  anchors: CoherenceAnchor[],
  previousAnchorId: string,
  newStatement: string,
  newTitle: string,
  revisionReason: string,
  lockedArtifactRefs: ArtifactRef[]
): { anchors: CoherenceAnchor[]; created: CoherenceAnchor } {
  const prev = anchors.find((a) => a.anchor_id === previousAnchorId);
  if (!prev) {
    throw new Error(`Якорь "${previousAnchorId}" не найден`);
  }

  const nextVersion = prev.version + 1;
  const newId = makeId('anc');
  const created: CoherenceAnchor = {
    anchor_id: newId,
    version: nextVersion,
    title: newTitle.trim() || prev.title,
    statement: newStatement.trim(),
    status: 'active',
    supersedes_anchor_id: prev.anchor_id,
    revision_reason: revisionReason.trim() || 'Пересмотр якоря',
    locked_artifact_refs: lockedArtifactRefs,
    created_at: new Date().toISOString(),
  };

  const updated = anchors.map((a) =>
    a.anchor_id === previousAnchorId ? { ...a, status: 'superseded' as const } : a
  );

  return {
    anchors: [created, ...updated],
    created,
  };
}

export function validateCoherenceFinding(input: {
  message: string;
  intentional_tension: boolean;
  tension_rationale?: string;
}): { valid: boolean; error?: string } {
  if (!input.message.trim()) {
    return { valid: false, error: 'Опишите суть замечания или художественного наблюдения.' };
  }
  if (input.intentional_tension && !(input.tension_rationale ?? '').trim()) {
    return {
      valid: false,
      error:
        'Для намеренного контраста (intentional_tension) обязательно укажите обоснование (tension_rationale).',
    };
  }
  return { valid: true };
}

export function recordCoherenceFinding(
  findings: CoherenceFinding[],
  input: Omit<CoherenceFinding, 'finding_id' | 'created_at'>
): CoherenceFinding[] {
  const check = validateCoherenceFinding(input);
  if (!check.valid) {
    throw new Error(check.error);
  }
  const finding: CoherenceFinding = {
    ...input,
    finding_id: makeId('fnd'),
    created_at: new Date().toISOString(),
  };
  return [finding, ...findings];
}
