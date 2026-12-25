import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  AIAdapter,
  GenerateLyricsDraftRequest,
  ReviewCoherenceRequest,
  ReviewPoeticRequest,
} from './server/ai/adapter';
import { GeminiAdapter } from './server/ai/geminiProvider';
import { LanguageCode } from './src/core/types';

const PORT = Number(process.env.PORT) || 3000;
const aiAdapter: AIAdapter = new GeminiAdapter();

const JSON_BODY_LIMIT = '512kb';
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const RATE_LIMIT_MAX_KEYS = 5_000;
const VALID_LANGUAGES = new Set<LanguageCode>(['ru', 'uk', 'en', 'other']);

const rateBuckets = new Map<string, number[]>();

function checkAiRateLimit(req: Request, res: Response, next: NextFunction): void {
  const now = Date.now();
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const existing = (rateBuckets.get(key) ?? []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);

  if (existing.length >= RATE_LIMIT_MAX_REQUESTS) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((RATE_LIMIT_WINDOW_MS - (now - existing[0])) / 1000)
    );
    res.setHeader('Retry-After', String(retryAfterSec));
    res.status(429).json({
      error: `Слишком много запросов к AI-маршрутам. Повторите попытку через ${retryAfterSec} с.`,
    });
    return;
  }

  existing.push(now);
  rateBuckets.set(key, existing);

  if (rateBuckets.size > RATE_LIMIT_MAX_KEYS) {
    for (const [bucketKey, timestamps] of rateBuckets.entries()) {
      const fresh = timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
      if (fresh.length === 0) {
        rateBuckets.delete(bucketKey);
      } else {
        rateBuckets.set(bucketKey, fresh);
      }
    }
  }

  next();
}

function sanitizeErrorText(raw: string): string {
  return raw
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/GEMINI_API_KEY\s*[:=]\s*[^\s,;]+/gi, 'GEMINI_API_KEY=[REDACTED]')
    .replace(/Bearer\s+[0-9A-Za-z._-]+/gi, 'Bearer [REDACTED]')
    .replace(/([?&]key=)[^&\s]+/gi, '$1[REDACTED]');
}

function formatServerError(err: unknown): { status: number; message: string } {
  const errorName = err instanceof Error ? err.name : '';
  const rawMsg = err instanceof Error ? err.message : '';
  const sanitized = sanitizeErrorText(rawMsg);

  if (errorName === 'TimeoutError') {
    return {
      status: 504,
      message: sanitized || 'Превышено время ожидания ответа AI-сервиса. Повторите попытку позже.',
    };
  }
  if (rawMsg.includes('GEMINI_API_KEY')) {
    return {
      status: 503,
      message: 'Серверный ключ GEMINI_API_KEY не настроен. Проверьте панель Settings > Secrets в Google AI Studio.',
    };
  }
  if (rawMsg.includes('RESOURCE_EXHAUSTED') || rawMsg.includes('429')) {
    return {
      status: 429,
      message: 'Превышена квота API Gemini. Повторите попытку позже или проверьте тариф в Settings > Secrets.',
    };
  }
  if (rawMsg.includes('PERMISSION_DENIED') || rawMsg.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Ключ API отклонён сервисом Gemini. Проверьте Settings > Secrets.',
    };
  }
  if (
    rawMsg.includes('Модель вернула')
  ) {
    return { status: 502, message: sanitized };
  }

  if (sanitized) {
    console.error('[CPSPU AI error]', sanitized);
  }
  return { status: 500, message: 'Внутренняя ошибка сервера AI-адаптера.' };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function readString(
  obj: Record<string, unknown>,
  field: string,
  maxLen: number,
  options: { required?: boolean; nonEmpty?: boolean } = {}
): { ok: true; value: string } | { ok: false; error: string } {
  const raw = obj[field];
  if (raw === undefined || raw === null) {
    if (options.required) {
      return { ok: false, error: `Требуется строковое поле ${field}.` };
    }
    return { ok: true, value: '' };
  }
  if (typeof raw !== 'string') {
    return { ok: false, error: `Поле ${field} должно быть строкой.` };
  }
  if (options.nonEmpty && !raw.trim()) {
    return { ok: false, error: `Поле ${field} не должно быть пустым.` };
  }
  if (raw.length > maxLen) {
    return { ok: false, error: `Поле ${field} превышает максимальную длину (${maxLen} символов).` };
  }
  return { ok: true, value: raw };
}

function readLanguage(value: unknown): LanguageCode {
  if (typeof value === 'string' && VALID_LANGUAGES.has(value as LanguageCode)) {
    return value as LanguageCode;
  }
  return 'ru';
}

function readStringArray(
  obj: Record<string, unknown>,
  field: string,
  maxItems: number,
  maxItemLen: number
): { ok: true; value: string[] } | { ok: false; error: string } {
  const raw = obj[field];
  if (raw === undefined || raw === null) return { ok: true, value: [] };
  if (!Array.isArray(raw)) {
    return { ok: false, error: `Поле ${field} должно быть массивом строк.` };
  }
  if (raw.length > maxItems) {
    return { ok: false, error: `Поле ${field} содержит больше ${maxItems} элементов.` };
  }
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') {
      return { ok: false, error: `Все элементы поля ${field} должны быть строками.` };
    }
    if (item.length > maxItemLen) {
      return {
        ok: false,
        error: `Элемент поля ${field} превышает максимальную длину (${maxItemLen} символов).`,
      };
    }
    result.push(item);
  }
  return { ok: true, value: result };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  app.use(express.json({ limit: JSON_BODY_LIMIT }));

  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (!err || typeof err !== 'object') {
      next(err);
      return;
    }
    const typedErr = err as { type?: string; status?: number };
    if (typedErr.type === 'entity.too.large' || typedErr.status === 413) {
      res.status(413).json({ error: `Превышен допустимый размер запроса (максимум ${JSON_BODY_LIMIT}).` });
      return;
    }
    if (typedErr.type === 'entity.parse.failed' || (err instanceof SyntaxError && 'body' in err)) {
      res.status(400).json({ error: 'Некорректный JSON в теле запроса.' });
      return;
    }
    next(err);
  });

  app.get('/api/ai/status', (_req: Request, res: Response) => {
    res.json({
      available: aiAdapter.isAvailable(),
      provider: aiAdapter.providerId,
      model: aiAdapter.modelId,
      reason: aiAdapter.getUnavailableReason(),
      audio: aiAdapter.getAudioStatus(),
    });
  });

  app.post('/api/ai/generate-lyrics', checkAiRateLimit, async (req: Request, res: Response) => {
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Ожидается JSON-объект в теле запроса.' });
      return;
    }
    const title = readString(req.body, 'title', 200, { required: true, nonEmpty: true });
    const instruction = readString(req.body, 'instruction', 4_000, { required: true, nonEmpty: true });
    const artisticGoal = readString(req.body, 'artisticGoal', 2_000);
    const scene = readString(req.body, 'scene', 4_000);
    const emotionalCenter = readString(req.body, 'emotionalCenter', 2_000);
    const narrativePerspective = readString(req.body, 'narrativePerspective', 1_000);
    const languageGuidelines = readString(req.body, 'languageGuidelines', 1_000);
    const existingSectionsText = readString(req.body, 'existingSectionsText', 20_000);
    const exclusions = readStringArray(req.body, 'exclusions', 50, 200);

    for (const check of [
      title,
      instruction,
      artisticGoal,
      scene,
      emotionalCenter,
      narrativePerspective,
      languageGuidelines,
      existingSectionsText,
      exclusions,
    ]) {
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }
    }

    const payload: GenerateLyricsDraftRequest = {
      title: (title as { ok: true; value: string }).value,
      language: readLanguage(req.body.language),
      artisticGoal: (artisticGoal as { ok: true; value: string }).value,
      scene: (scene as { ok: true; value: string }).value,
      emotionalCenter: (emotionalCenter as { ok: true; value: string }).value,
      narrativePerspective: (narrativePerspective as { ok: true; value: string }).value,
      exclusions: (exclusions as { ok: true; value: string[] }).value,
      existingSectionsText: (existingSectionsText as { ok: true; value: string }).value || undefined,
      instruction: (instruction as { ok: true; value: string }).value,
      languageGuidelines: (languageGuidelines as { ok: true; value: string }).value,
    };

    try {
      const result = await aiAdapter.generateLyricsDraft(payload);
      res.json(result);
    } catch (err) {
      const mapped = formatServerError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/ai/review-poetic', checkAiRateLimit, async (req: Request, res: Response) => {
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Ожидается JSON-объект в теле запроса.' });
      return;
    }
    const title = readString(req.body, 'title', 200, { required: true });
    const lyricsText = readString(req.body, 'lyricsText', 20_000, { required: true, nonEmpty: true });
    const languageGuidelines = readString(req.body, 'languageGuidelines', 1_000);
    const musicSummary = readString(req.body, 'musicSummary', 6_000);
    const vocalSummary = readString(req.body, 'vocalSummary', 4_000);

    for (const check of [title, lyricsText, languageGuidelines, musicSummary, vocalSummary]) {
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }
    }

    const payload: ReviewPoeticRequest = {
      title: (title as { ok: true; value: string }).value,
      language: readLanguage(req.body.language),
      languageGuidelines: (languageGuidelines as { ok: true; value: string }).value,
      lyricsText: (lyricsText as { ok: true; value: string }).value,
      musicSummary: (musicSummary as { ok: true; value: string }).value,
      vocalSummary: (vocalSummary as { ok: true; value: string }).value,
    };

    try {
      const result = await aiAdapter.reviewPoeticIntegrity(payload);
      res.json(result);
    } catch (err) {
      const mapped = formatServerError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/ai/review-coherence', checkAiRateLimit, async (req: Request, res: Response) => {
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Ожидается JSON-объект в теле запроса.' });
      return;
    }
    const title = readString(req.body, 'title', 200, { required: true, nonEmpty: true });
    const workType = readString(req.body, 'workType', 60);
    const anchorsText = readString(req.body, 'anchorsText', 8_000);
    const linksText = readString(req.body, 'linksText', 8_000);
    const lyricsText = readString(req.body, 'lyricsText', 20_000);
    const musicSummary = readString(req.body, 'musicSummary', 6_000);
    const vocalSummary = readString(req.body, 'vocalSummary', 4_000);

    for (const check of [
      title,
      workType,
      anchorsText,
      linksText,
      lyricsText,
      musicSummary,
      vocalSummary,
    ]) {
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }
    }

    const payload: ReviewCoherenceRequest = {
      title: (title as { ok: true; value: string }).value,
      workType: (workType as { ok: true; value: string }).value,
      anchorsText: (anchorsText as { ok: true; value: string }).value,
      linksText: (linksText as { ok: true; value: string }).value,
      lyricsText: (lyricsText as { ok: true; value: string }).value,
      musicSummary: (musicSummary as { ok: true; value: string }).value,
      vocalSummary: (vocalSummary as { ok: true; value: string }).value,
    };

    try {
      const result = await aiAdapter.reviewCoherence(payload);
      res.json(result);
    } catch (err) {
      const mapped = formatServerError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Honest endpoint: audio generation is explicitly unavailable in v0.1
  app.post('/api/audio/generate', (_req: Request, res: Response) => {
    const status = aiAdapter.getAudioStatus();
    res.status(501).json({
      status: status.status,
      provider: status.provider,
      error: status.reason,
      audioUrl: null,
    });
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API-маршрут не найден.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CPSPU Creative Studio listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', sanitizeErrorText(err instanceof Error ? err.message : String(err)));
  process.exit(1);
});

