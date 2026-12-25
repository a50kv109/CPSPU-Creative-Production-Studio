import { AudioCapabilityStatus, LanguageCode } from '../../src/core/types';

export interface GenerateLyricsDraftRequest {
  title: string;
  language: LanguageCode;
  artisticGoal: string;
  scene: string;
  emotionalCenter: string;
  narrativePerspective: string;
  exclusions: string[];
  existingSectionsText?: string;
  instruction: string;
  languageGuidelines: string;
}

export interface GenerateLyricsDraftResponse {
  sections: Array<{
    section_id: string;
    kind: 'intro' | 'verse' | 'pre_chorus' | 'chorus' | 'bridge' | 'outro' | 'spoken' | 'other';
    label: string;
    lines: string[];
    prosody_notes?: string;
  }>;
  model: string;
  provider: string;
  notes: string;
}

export interface ReviewPoeticRequest {
  title: string;
  language: LanguageCode;
  languageGuidelines: string;
  lyricsText: string;
  musicSummary: string;
  vocalSummary: string;
}

export interface ReviewPoeticResponse {
  formal_level_notes: string;
  speech_level_notes: string;
  artistic_level_notes: string;
  poetic_to_music_fit_notes: string;
  reviewer_summary: string;
  model: string;
  provider: string;
}

export interface ReviewCoherenceRequest {
  title: string;
  workType: string;
  anchorsText: string;
  linksText: string;
  lyricsText: string;
  musicSummary: string;
  vocalSummary: string;
}

export interface ReviewCoherenceResponse {
  findings: Array<{
    level: 'local' | 'cross_component' | 'global';
    severity: 'note' | 'attention' | 'conflict';
    message: string;
    affected_refs: string[];
    suggested_intentional_tension: boolean;
  }>;
  summary: string;
  model: string;
  provider: string;
}

export interface AudioStatusPayload {
  status: AudioCapabilityStatus;
  provider: string;
  reason: string;
}

/**
 * Provider-agnostic AI adapter interface so Gemini can be swapped or complemented
 * with other models without rewriting domain modules or UI.
 */
export interface AIAdapter {
  readonly providerId: string;
  readonly modelId: string;
  isAvailable(): boolean;
  getUnavailableReason(): string | undefined;
  getAudioStatus(): AudioStatusPayload;
  generateLyricsDraft(req: GenerateLyricsDraftRequest): Promise<GenerateLyricsDraftResponse>;
  reviewPoeticIntegrity(req: ReviewPoeticRequest): Promise<ReviewPoeticResponse>;
  reviewCoherence(req: ReviewCoherenceRequest): Promise<ReviewCoherenceResponse>;
}

/**
 * Honest default AudioAdapter: no external audio generator (e.g. Suno / paid Lyria)
 * is connected in v0.1. Never fakes audio generation or masks unavailability.
 */
export function getUnavailableAudioStatus(): AudioStatusPayload {
  return {
    status: 'unavailable',
    provider: 'none',
    reason:
      'В версии v0.1 аудиогенератор не подключён (прямая интеграция с Suno отсутствует). Используйте экспорт структурированного Prompt Pack для внешнего генератора.',
  };
}
