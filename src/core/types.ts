/**
 * CPSPU Creative Studio v0.1 — Core Domain Types
 * Three status axes are strictly decoupled:
 *   1. ProjectStatus  (readiness of the entire creative work)
 *   2. TaskStatus     (progress of a workflow task)
 *   3. ArtifactStatus (lifecycle of an immutable artifact version)
 */

export type ProjectStatus =
  | 'draft'
  | 'in_progress'
  | 'audio_pending'
  | 'in_review'
  | 'approved'
  | 'archived';

export type TaskStatus =
  | 'pending'
  | 'ready'
  | 'in_progress'
  | 'needs_recheck'
  | 'blocked'
  | 'completed'
  | 'skipped'
  | 'not_applicable';

export type ArtifactStatus =
  | 'draft'
  | 'keep'
  | 'approved'
  | 'superseded';

export type CoherenceCheckStatus =
  | 'unverified'
  | 'verified'
  | 'needs_recheck'
  | 'tension_accepted'
  | 'flagged';

export type AudioCapabilityStatus =
  | 'unavailable'
  | 'pending_setup'
  | 'error'
  | 'ready';

export type WorkType =
  | 'song_new'
  | 'poem_to_song'
  | 'music_for_lyrics'
  | 'partial_revision'
  | 'instrumental'
  | 'multimedia';

export type LanguageCode = 'ru' | 'uk' | 'en' | 'other';

export type DomainModuleId =
  | 'core'
  | 'literary'
  | 'music'
  | 'multimedia'
  | 'ccl'
  | 'export';

export type ArtifactType =
  | 'lyrics'
  | 'music_passport'
  | 'vocal_profile'
  | 'character_passport'
  | 'visual_passport'
  | 'poetic_review'
  | 'export_prompt_pack';

export type SectionKind =
  | 'intro'
  | 'verse'
  | 'pre_chorus'
  | 'chorus'
  | 'bridge'
  | 'outro'
  | 'spoken'
  | 'other';

export interface ProjectPassport {
  id: string;
  schema_version: '0.1';
  title: string;
  subtitle?: string;
  language: LanguageCode;
  work_type: WorkType;
  artistic_goal: string;
  audience: string;
  constraints: string[];
  done_criteria: string[];
  project_status: ProjectStatus;
  created_at: string;
  updated_at: string;
}

export interface StyleOption {
  id: string;
  label: string;
  description: string;
  mood_tags: string[];
  references: string[];
}

export interface CreativeBrief {
  scene: string;
  emotional_center: string;
  narrative_perspective: string;
  style_options: StyleOption[];
  selected_style_ref: string | null;
  exclusions: string[];
}

export interface TaskNode {
  task_id: string;
  title: string;
  domain_module: DomainModuleId;
  depends_on: string[];
  input_artifact_ids: string[];
  output_artifact_type?: ArtifactType;
  executor_type: 'human' | 'ai' | 'deterministic';
  execution_mode: 'real' | 'manual' | 'simulated';
  task_status: TaskStatus;
  notes?: string;
}

export interface ArtifactRef {
  artifact_id: string;
  version: number;
}

export interface ArtifactProvenance {
  input_artifact_refs: ArtifactRef[];
  executor_id: string;
  model_or_service: string;
  prompt_version?: string;
  generation_params?: Record<string, string | number | boolean>;
  created_at: string;
}

export interface LyricSection {
  section_id: string;
  kind: SectionKind;
  label: string;
  lines: string[];
  breath_marks?: string[];
  prosody_notes?: string;
}

export interface LyricsPayload {
  language: LanguageCode;
  sections: LyricSection[];
  free_notes?: string;
}

export interface DramaturgySegment {
  id: string;
  section_ref: string;
  genre_or_texture: string;
  energy_level: 'low' | 'rising' | 'peak' | 'release' | 'sparse';
  transition_note: string;
}

export interface MusicPassportPayload {
  genre_blend: string;
  tempo_bpm_range: string;
  time_signature: string;
  key_or_mode: string;
  density_profile: string;
  tension_curve: string;
  instrumentation: string[];
  dramaturgy_segments: DramaturgySegment[];
  genre_transitions_rationale: string;
  exclusions: string[];
}

export interface VocalProfilePayload {
  profile_name: string;
  character_ref?: string;
  physical_age_note: string;
  vocal_delivery_style: string;
  register_and_timbre: string;
  articulation_and_breathing: string;
  emotional_arc: string;
  exclusions: string[];
}

export interface CharacterPassportPayload {
  name: string;
  role_or_archetype: string;
  voice_and_traits: string;
  emotional_core: string;
  constraints: string[];
}

export interface VisualPassportPayload {
  visual_concept: string;
  palette_notes: string;
  lighting_and_atmosphere: string;
  scene_references: string[];
  exclusions: string[];
}

export interface DeterministicLineCheck {
  section_id: string;
  label: string;
  line_count: number;
  syllable_counts: number[];
  notes: string[];
}

export interface PoeticReviewPayload {
  language: LanguageCode;
  source_status: 'built_in_rules' | 'ai_review' | 'human_review';
  target_lyrics_ref: ArtifactRef;
  formal_checks: DeterministicLineCheck[];
  formal_level_notes: string;
  speech_level_notes: string;
  artistic_level_notes: string;
  poetic_to_music_fit_notes: string;
  reviewer_summary: string;
}

export interface ExportPromptPackPayload {
  style_prompt: string;
  vocal_direction: string;
  lyrics_block: string;
  exclusions_block: string;
  honest_audio_notice: string;
}

export type ArtifactPayload =
  | LyricsPayload
  | MusicPassportPayload
  | VocalProfilePayload
  | CharacterPassportPayload
  | VisualPassportPayload
  | PoeticReviewPayload
  | ExportPromptPackPayload;

export interface ArtifactVersion<TPayload extends ArtifactPayload = ArtifactPayload> {
  artifact_id: string;
  logical_key: string;
  version: number;
  parent_version?: number;
  artifact_type: ArtifactType;
  title: string;
  status: ArtifactStatus;
  revision_reason?: string;
  changed_fragment_refs?: string[];
  payload: TPayload;
  provenance: ArtifactProvenance;
}

export interface CoherenceAnchor {
  anchor_id: string;
  version: number;
  title: string;
  statement: string;
  status: 'active' | 'superseded';
  supersedes_anchor_id?: string;
  revision_reason?: string;
  locked_artifact_refs: ArtifactRef[];
  created_at: string;
}

export type CoherenceRelationType =
  | 'theme_alignment'
  | 'prosody_to_music'
  | 'character_to_vocal'
  | 'visual_to_mood'
  | 'anchor_lock'
  | 'custom';

export interface CoherenceLink {
  link_id: string;
  title: string;
  source_artifact_id: string;
  source_fragment_ref?: string;
  target_artifact_id: string;
  target_fragment_ref?: string;
  relation_type: CoherenceRelationType;
  check_mode: 'deterministic' | 'ai_review' | 'human';
  check_status: CoherenceCheckStatus;
  linked_task_id?: string;
  last_checked_at?: string;
  note?: string;
}

export interface CoherenceFinding {
  finding_id: string;
  link_id?: string;
  level: 'local' | 'cross_component' | 'global';
  severity: 'note' | 'attention' | 'conflict';
  message: string;
  affected_refs: string[];
  intentional_tension: boolean;
  tension_rationale?: string;
  resolution_status: 'open' | 'accepted' | 'resolved';
  created_at: string;
}

export type EventType =
  | 'PROJECT_CREATED'
  | 'PROJECT_STATUS_CHANGED'
  | 'BRIEF_UPDATED'
  | 'TASK_STATUS_CHANGED'
  | 'ARTIFACT_VERSION_CREATED'
  | 'ARTIFACT_STATUS_CHANGED'
  | 'ANCHOR_CREATED'
  | 'ANCHOR_SUPERSEDED'
  | 'LINK_UPDATED'
  | 'CHANGE_IMPACT_PROPAGATED'
  | 'FINDING_RECORDED'
  | 'REVIEW_RECORDED'
  | 'EXPORT_GENERATED';

export interface EventLogEntry {
  event_id: string;
  timestamp: string;
  actor: string;
  event_type: EventType;
  entity_ref: string;
  summary: string;
}

export interface CPSPUProjectBundle {
  format: 'cpspu-project';
  format_version: '0.1.0';
  exported_at: string;
  passport: ProjectPassport;
  brief: CreativeBrief;
  tasks: TaskNode[];
  artifacts: ArtifactVersion[];
  anchors: CoherenceAnchor[];
  links: CoherenceLink[];
  findings: CoherenceFinding[];
  events: EventLogEntry[];
}

export type StudioView =
  | 'brief'
  | 'workflow'
  | 'literary'
  | 'music'
  | 'coherence'
  | 'registry';

export interface AudioStatusInfo {
  status: AudioCapabilityStatus;
  provider: string;
  reason: string;
}

export interface AIStatusInfo {
  available: boolean;
  provider: string;
  model: string;
  reason?: string;
  audio: AudioStatusInfo;
}

export const WORK_TYPE_LABELS: Record<WorkType, string> = {
  song_new: 'A · Новая песня',
  poem_to_song: 'B · Готовое стихотворение',
  music_for_lyrics: 'C · Музыка на готовый текст',
  partial_revision: 'D · Частичная редактура',
  instrumental: 'E · Инструментальная заставка',
  multimedia: 'F · Мультимедийный проект',
};

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  draft: 'Черновик замысла',
  in_progress: 'В работе',
  audio_pending: 'Ожидает аудиогенерации',
  in_review: 'На проверке',
  approved: 'Утверждено',
  archived: 'В архиве',
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  pending: 'Ожидает',
  ready: 'Готово к старту',
  in_progress: 'В процессе',
  needs_recheck: 'Нужна перепроверка',
  blocked: 'Заблокировано',
  completed: 'Завершено',
  skipped: 'Пропущено',
  not_applicable: 'Неприменимо',
};

export const ARTIFACT_STATUS_LABELS: Record<ArtifactStatus, string> = {
  draft: 'Черновик',
  keep: 'Сохранить (keep)',
  approved: 'Утверждено',
  superseded: 'Замещено версией',
};

export const COHERENCE_STATUS_LABELS: Record<CoherenceCheckStatus, string> = {
  unverified: 'Не проверено',
  verified: 'Подтверждено',
  needs_recheck: 'Нужна перепроверка',
  tension_accepted: 'Контраст принят',
  flagged: 'Есть замечание',
};

export const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  ru: 'Русский (ru)',
  uk: 'Українська (uk)',
  en: 'English (en)',
  other: 'Другой',
};

export const SECTION_KIND_LABELS: Record<SectionKind, string> = {
  intro: 'Интро',
  verse: 'Куплет',
  pre_chorus: 'Предприпев',
  chorus: 'Припев',
  bridge: 'Бридж',
  outro: 'Аутро',
  spoken: 'Речитатив / текст',
  other: 'Фрагмент',
};

export const RELATION_TYPE_LABELS: Record<CoherenceRelationType, string> = {
  theme_alignment: 'Соответствие замыслу',
  prosody_to_music: 'Поэтика → Музыка',
  character_to_vocal: 'Персонаж → Вокал',
  visual_to_mood: 'Визуал → Атмосфера',
  anchor_lock: 'Привязка к якорю',
  custom: 'Пользовательская связь',
};
