import { GoogleGenAI } from '@google/genai';
import {
  AIAdapter,
  AudioStatusPayload,
  GenerateLyricsDraftRequest,
  GenerateLyricsDraftResponse,
  getUnavailableAudioStatus,
  ReviewCoherenceRequest,
  ReviewCoherenceResponse,
  ReviewPoeticRequest,
  ReviewPoeticResponse,
} from './adapter';

const DEFAULT_MODEL = 'gemini-helium';
const DEFAULT_TIMEOUT_MS = 45_000;

function resolveTimeoutMs(): number {
  const raw = Number(process.env.AI_REQUEST_TIMEOUT_MS);
  if (Number.isFinite(raw) && raw >= 5_000 && raw <= 120_000) {
    return Math.round(raw);
  }
  return DEFAULT_TIMEOUT_MS;
}

class AiTimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TimeoutError';
  }
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            new AiTimeoutError(
              `Превышено время ожидания ответа AI-сервиса (${Math.round(timeoutMs / 1000)} с).`
            )
          );
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function parseJsonResponse<T>(raw: string | undefined): T {
  const trimmed = raw?.trim();
  if (!trimmed) {
    throw new Error('Модель вернула пустой ответ.');
  }
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    throw new Error('Модель вернула некорректный JSON-ответ.');
  }
}


export class GeminiAdapter implements AIAdapter {
  readonly providerId = 'gemini';
  readonly modelId = DEFAULT_MODEL;
  private client: GoogleGenAI | null = null;

  private getClient(): GoogleGenAI {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || !apiKey.trim()) {
      throw new Error(
        'Серверный ключ GEMINI_API_KEY не настроен. Проверьте панель Settings > Secrets в Google AI Studio.'
      );
    }
    if (!this.client) {
      this.client = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
    }
    return this.client;
  }

  isAvailable(): boolean {
    return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
  }

  getUnavailableReason(): string | undefined {
    if (this.isAvailable()) return undefined;
    return 'Серверный ключ GEMINI_API_KEY не обнаружен в окружении. Ручная работа, версии, CCL и экспорт полностью доступны.';
  }

  getAudioStatus(): AudioStatusPayload {
    return getUnavailableAudioStatus();
  }

  async generateLyricsDraft(req: GenerateLyricsDraftRequest): Promise<GenerateLyricsDraftResponse> {
    const ai = this.getClient();
    const systemInstruction = [
      'Ты опытный поэт-песенник и редактор в среде CPSPU Creative Studio.',
      req.languageGuidelines,
      'Пиши живым песенным языком без штампов, канцеляризмов и театральной декламации.',
      'Соблюдай стабильные идентификаторы section_id (например: verse_1, chorus_1, verse_2, bridge_1).',
      'Не добавляй числовые оценки качества.',
    ].join(' ');

    const prompt = [
      `Проект: ${req.title}`,
      `Художественная цель: ${req.artisticGoal}`,
      `Сцена: ${req.scene}`,
      `Эмоциональный центр: ${req.emotionalCenter}`,
      `Перспектива: ${req.narrativePerspective}`,
      `Исключения: ${req.exclusions.join(', ') || 'нет'}`,
      req.existingSectionsText ? `Текущие секции:\n${req.existingSectionsText}` : '',
      `Задача автора: ${req.instruction}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const interaction = await withTimeout(
      ai.interactions.create({
      model: this.modelId,
      input: prompt,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            sections: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  section_id: { type: 'string' },
                  kind: {
                    type: 'string',
                    enum: [
                      'intro',
                      'verse',
                      'pre_chorus',
                      'chorus',
                      'bridge',
                      'outro',
                      'spoken',
                      'other',
                    ],
                  },
                  label: { type: 'string' },
                  lines: { type: 'array', items: { type: 'string' } },
                  prosody_notes: { type: 'string' },
                },
                required: ['section_id', 'kind', 'label', 'lines'],
              },
            },
            notes: { type: 'string' },
          },
          required: ['sections', 'notes'],
        },
      },
      }),
      resolveTimeoutMs()
    );

    const parsed = parseJsonResponse<{
      sections: GenerateLyricsDraftResponse['sections'];
      notes: string;
    }>(interaction.output_text);
    if (!parsed || !Array.isArray(parsed.sections) || typeof parsed.notes !== 'string') {
      throw new Error('Модель вернула неполную структуру секций.');
    }
    return {
      sections: parsed.sections,
      notes: parsed.notes,
      model: this.modelId,
      provider: this.providerId,
    };
  }

  async reviewPoeticIntegrity(req: ReviewPoeticRequest): Promise<ReviewPoeticResponse> {
    const ai = this.getClient();
    const systemInstruction = [
      'Ты деликатный и точный литературный редактор в CPSPU Creative Studio.',
      'Проведи Poetic Integrity Review строго на 3 уровнях + Poetic-to-Music Fit.',
      req.languageGuidelines,
      'Запрещено выводить числовые баллы, рейтинги или проценты качества — пиши предметные качественные наблюдения.',
    ].join(' ');

    const prompt = [
      `Произведение: ${req.title}`,
      `Текст:\n${req.lyricsText}`,
      `Музыкальный паспорт:\n${req.musicSummary || 'Не заполнен'}`,
      `Вокальный профиль:\n${req.vocalSummary || 'Не заполнен'}`,
    ].join('\n\n');

    const interaction = await withTimeout(
      ai.interactions.create({
      model: this.modelId,
      input: prompt,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            formal_level_notes: { type: 'string' },
            speech_level_notes: { type: 'string' },
            artistic_level_notes: { type: 'string' },
            poetic_to_music_fit_notes: { type: 'string' },
            reviewer_summary: { type: 'string' },
          },
          required: [
            'formal_level_notes',
            'speech_level_notes',
            'artistic_level_notes',
            'poetic_to_music_fit_notes',
            'reviewer_summary',
          ],
        },
      },
      }),
      resolveTimeoutMs()
    );

    const parsed = parseJsonResponse<Omit<ReviewPoeticResponse, 'model' | 'provider'>>(
      interaction.output_text
    );
    if (!parsed || typeof parsed.reviewer_summary !== 'string') {
      throw new Error('Модель вернула неполную структуру литературного разбора.');
    }
    return {
      ...parsed,
      model: this.modelId,
      provider: this.providerId,
    };
  }

  async reviewCoherence(req: ReviewCoherenceRequest): Promise<ReviewCoherenceResponse> {
    const ai = this.getClient();
    const systemInstruction = [
      'Ты аналитик художественной целостности (Creative Coherence Layer) в CPSPU Creative Studio.',
      'Ищи конкретные несоответствия между якорями, текстом, музыкой и вокальным профилем.',
      'Намеренные контрасты и смены жанров НЕ являются автоматически ошибками — отмечай suggested_intentional_tension: true.',
      'Никаких числовых баллов или единого индекса качества.',
    ].join(' ');

    const prompt = [
      `Проект: ${req.title} (${req.workType})`,
      `Активные якоря:\n${req.anchorsText || 'Нет'}`,
      `Связи:\n${req.linksText || 'Нет'}`,
      `Текст:\n${req.lyricsText || 'Инструментал / отсутствует'}`,
      `Музыкальный паспорт:\n${req.musicSummary || 'Не заполнен'}`,
      `Вокальный профиль:\n${req.vocalSummary || 'Не заполнен'}`,
    ].join('\n\n');

    const interaction = await withTimeout(
      ai.interactions.create({
      model: this.modelId,
      input: prompt,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            findings: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  level: { type: 'string', enum: ['local', 'cross_component', 'global'] },
                  severity: { type: 'string', enum: ['note', 'attention', 'conflict'] },
                  message: { type: 'string' },
                  affected_refs: { type: 'array', items: { type: 'string' } },
                  suggested_intentional_tension: { type: 'boolean' },
                },
                required: [
                  'level',
                  'severity',
                  'message',
                  'affected_refs',
                  'suggested_intentional_tension',
                ],
              },
            },
            summary: { type: 'string' },
          },
          required: ['findings', 'summary'],
        },
      },
      }),
      resolveTimeoutMs()
    );

    const parsed = parseJsonResponse<Omit<ReviewCoherenceResponse, 'model' | 'provider'>>(
      interaction.output_text
    );
    if (!parsed || !Array.isArray(parsed.findings) || typeof parsed.summary !== 'string') {
      throw new Error('Модель вернула неполную структуру проверки связности.');
    }
    return {
      ...parsed,
      model: this.modelId,
      provider: this.providerId,
    };
  }
}
