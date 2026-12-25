import { AIStatusInfo, LanguageCode, LyricSection } from '../core/types';

export interface GenerateLyricsClientResult {
  sections: LyricSection[];
  notes: string;
  model: string;
  provider: string;
}

export interface ReviewPoeticClientResult {
  formal_level_notes: string;
  speech_level_notes: string;
  artistic_level_notes: string;
  poetic_to_music_fit_notes: string;
  reviewer_summary: string;
  model: string;
  provider: string;
}

export interface ReviewCoherenceClientResult {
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

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data?.error === 'string'
        ? data.error
        : `Ошибка запроса к серверному адаптеру (${response.status}).`
    );
  }
  return data as T;
}

export async function fetchAiStatus(): Promise<AIStatusInfo> {
  const response = await fetch('/api/ai/status');
  if (!response.ok) {
    return {
      available: false,
      provider: 'unavailable',
      model: 'none',
      reason: 'Не удалось связаться с серверным прокси /api/ai/status.',
      audio: {
        status: 'unavailable',
        provider: 'none',
        reason: 'Аудиогенератор не подключён в v0.1.',
      },
    };
  }
  return (await response.json()) as AIStatusInfo;
}

export function requestLyricsDraft(payload: {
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
}): Promise<GenerateLyricsClientResult> {
  return postJson<GenerateLyricsClientResult>('/api/ai/generate-lyrics', payload);
}

export function requestPoeticReview(payload: {
  title: string;
  language: LanguageCode;
  languageGuidelines: string;
  lyricsText: string;
  musicSummary: string;
  vocalSummary: string;
}): Promise<ReviewPoeticClientResult> {
  return postJson<ReviewPoeticClientResult>('/api/ai/review-poetic', payload);
}

export function requestCoherenceReview(payload: {
  title: string;
  workType: string;
  anchorsText: string;
  linksText: string;
  lyricsText: string;
  musicSummary: string;
  vocalSummary: string;
}): Promise<ReviewCoherenceClientResult> {
  return postJson<ReviewCoherenceClientResult>('/api/ai/review-coherence', payload);
}

export async function requestAudioGenerationCheck(): Promise<{
  status: string;
  error: string;
}> {
  const response = await fetch('/api/audio/generate', { method: 'POST' });
  const data = await response.json().catch(() => ({}));
  return {
    status: typeof data?.status === 'string' ? data.status : 'unavailable',
    error:
      typeof data?.error === 'string'
        ? data.error
        : 'Аудиогенератор не подключён в v0.1.',
  };
}
