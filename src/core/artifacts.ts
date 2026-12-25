import {
  ArtifactPayload,
  ArtifactProvenance,
  ArtifactStatus,
  ArtifactType,
  ArtifactVersion,
  EventLogEntry,
  EventType,
} from './types';

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function appendEvent(
  events: EventLogEntry[],
  actor: string,
  event_type: EventType,
  entity_ref: string,
  summary: string
): EventLogEntry[] {
  const entry: EventLogEntry = {
    event_id: makeId('evt'),
    timestamp: new Date().toISOString(),
    actor,
    event_type,
    entity_ref,
    summary,
  };
  return [entry, ...events];
}

export function getLatestVersion<T extends ArtifactPayload = ArtifactPayload>(
  artifacts: ArtifactVersion[],
  artifactId: string
): ArtifactVersion<T> | undefined {
  const versions = artifacts
    .filter((a) => a.artifact_id === artifactId)
    .sort((a, b) => b.version - a.version);
  return versions[0] as ArtifactVersion<T> | undefined;
}

export function getLatestArtifactsByType<T extends ArtifactPayload = ArtifactPayload>(
  artifacts: ArtifactVersion[],
  type: ArtifactType
): ArtifactVersion<T>[] {
  const map = new Map<string, ArtifactVersion<T>>();
  for (const item of artifacts) {
    if (item.artifact_type !== type) continue;
    const existing = map.get(item.artifact_id);
    if (!existing || item.version > existing.version) {
      map.set(item.artifact_id, item as ArtifactVersion<T>);
    }
  }
  return [...map.values()];
}

export interface CreateRevisionParams<T extends ArtifactPayload> {
  artifact_id: string;
  logical_key: string;
  artifact_type: ArtifactType;
  title: string;
  payload: T;
  revision_reason: string;
  changed_fragment_refs?: string[];
  provenance: Omit<ArtifactProvenance, 'created_at'>;
  markPreviousAs?: 'superseded' | 'keep';
}

/**
 * Creates a strictly immutable new version (v(n+1)).
 * Previous 'keep' or 'approved' versions are NEVER deleted — only optionally marked 'superseded'
 * (or preserved as 'keep' when explicitly requested).
 */
export function createArtifactRevision<T extends ArtifactPayload>(
  artifacts: ArtifactVersion[],
  params: CreateRevisionParams<T>
): { artifacts: ArtifactVersion[]; created: ArtifactVersion<T> } {
  const existingVersions = artifacts.filter((a) => a.artifact_id === params.artifact_id);
  const maxVersion = existingVersions.reduce((max, item) => Math.max(max, item.version), 0);
  const nextVersion = maxVersion + 1;

  const updated = artifacts.map((item) => {
    if (item.artifact_id !== params.artifact_id || item.version !== maxVersion) {
      return item;
    }
    if (params.markPreviousAs === 'superseded' && item.status !== 'approved') {
      return { ...item, status: 'superseded' as ArtifactStatus };
    }
    if (params.markPreviousAs === 'keep' && item.status === 'draft') {
      return { ...item, status: 'keep' as ArtifactStatus };
    }
    return item;
  });

  const created: ArtifactVersion<T> = {
    artifact_id: params.artifact_id,
    logical_key: params.logical_key,
    version: nextVersion,
    parent_version: maxVersion > 0 ? maxVersion : undefined,
    artifact_type: params.artifact_type,
    title: params.title,
    status: 'draft',
    revision_reason: params.revision_reason.trim() || 'Новая версия',
    changed_fragment_refs: params.changed_fragment_refs,
    payload: params.payload,
    provenance: {
      ...params.provenance,
      created_at: new Date().toISOString(),
    },
  };

  return {
    artifacts: [...updated, created],
    created,
  };
}

export function setArtifactVersionStatus(
  artifacts: ArtifactVersion[],
  artifactId: string,
  version: number,
  nextStatus: ArtifactStatus
): ArtifactVersion[] {
  return artifacts.map((item) => {
    if (item.artifact_id !== artifactId) return item;
    if (item.version === version) {
      return { ...item, status: nextStatus };
    }
    // If approving a version, move other previously approved versions of same logical artifact to 'keep' (never delete)
    if (nextStatus === 'approved' && item.status === 'approved') {
      return { ...item, status: 'keep' };
    }
    return item;
  });
}
