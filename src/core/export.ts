import { getLatestArtifactsByType } from './artifacts';
import { validateDag } from './dag';
import {
  ARTIFACT_STATUS_LABELS,
  CharacterPassportPayload,
  CPSPUProjectBundle,
  ExportPromptPackPayload,
  LANGUAGE_LABELS,
  LyricsPayload,
  MusicPassportPayload,
  PROJECT_STATUS_LABELS,
  TASK_STATUS_LABELS,
  VisualPassportPayload,
  VocalProfilePayload,
  WORK_TYPE_LABELS,
} from './types';

export function buildExportBundle(
  project: Omit<CPSPUProjectBundle, 'format' | 'format_version' | 'exported_at'>
): CPSPUProjectBundle {
  return {
    format: 'cpspu-project',
    format_version: '0.1.0',
    exported_at: new Date().toISOString(),
    ...project,
  };
}

export function exportProjectJson(bundle: CPSPUProjectBundle): string {
  return JSON.stringify(bundle, null, 2);
}

export function buildExternalPromptPack(bundle: CPSPUProjectBundle): ExportPromptPackPayload {
  const latestLyrics = getLatestArtifactsByType<LyricsPayload>(bundle.artifacts, 'lyrics')[0];
  const latestMusic = getLatestArtifactsByType<MusicPassportPayload>(
    bundle.artifacts,
    'music_passport'
  )[0];
  const latestVocal = getLatestArtifactsByType<VocalProfilePayload>(
    bundle.artifacts,
    'vocal_profile'
  )[0];

  const isInstrumental = bundle.passport.work_type === 'instrumental';

  const styleParts: string[] = [];
  if (latestMusic) {
    const m = latestMusic.payload;
    if (m.genre_blend) styleParts.push(m.genre_blend);
    if (m.tempo_bpm_range) styleParts.push(`Tempo: ${m.tempo_bpm_range}`);
    if (m.time_signature) styleParts.push(`Meter: ${m.time_signature}`);
    if (m.key_or_mode) styleParts.push(`Key/Mode: ${m.key_or_mode}`);
    if (m.density_profile) styleParts.push(`Density: ${m.density_profile}`);
    if (m.tension_curve) styleParts.push(`Arc: ${m.tension_curve}`);
    if (m.instrumentation.length > 0) {
      styleParts.push(`Instruments: ${m.instrumentation.join(', ')}`);
    }
    if (m.dramaturgy_segments.length > 0) {
      styleParts.push(
        `Transitions: ${m.dramaturgy_segments
          .map((seg) => `${seg.section_ref} [${seg.genre_or_texture}, ${seg.energy_level}]`)
          .join(' → ')}`
      );
    }
  } else {
    styleParts.push('Музыкальный паспорт ещё не заполнен.');
  }

  let vocalDirection = 'Инструментальная композиция (вокал не используется).';
  if (!isInstrumental) {
    if (latestVocal) {
      const v = latestVocal.payload;
      vocalDirection = [
        `Профиль: ${v.profile_name}`,
        v.physical_age_note ? `Образ / возраст: ${v.physical_age_note}` : '',
        v.vocal_delivery_style ? `Подача: ${v.vocal_delivery_style}` : '',
        v.register_and_timbre ? `Тембр / регистр: ${v.register_and_timbre}` : '',
        v.articulation_and_breathing ? `Дикция и дыхание: ${v.articulation_and_breathing}` : '',
        v.emotional_arc ? `Эмоциональная дуга: ${v.emotional_arc}` : '',
      ]
        .filter(Boolean)
        .join('\n');
    } else {
      vocalDirection = 'Вокальный профиль ещё не заполнен.';
    }
  }

  let lyricsBlock = '[Instrumental]';
  if (!isInstrumental) {
    if (latestLyrics && latestLyrics.payload.sections.length > 0) {
      lyricsBlock = latestLyrics.payload.sections
        .map((s) => {
          const header = `[${s.label}] (${s.section_id})`;
          return `${header}\n${s.lines.join('\n')}`;
        })
        .join('\n\n');
    } else {
      lyricsBlock = 'Текст песни ещё не добавлен.';
    }
  }

  const exclusions = [
    ...bundle.brief.exclusions,
    ...(latestMusic?.payload.exclusions ?? []),
    ...(isInstrumental ? [] : latestVocal?.payload.exclusions ?? []),
  ].filter((v, i, arr) => v.trim() && arr.indexOf(v) === i);

  return {
    style_prompt: styleParts.join(' | '),
    vocal_direction: vocalDirection,
    lyrics_block: lyricsBlock,
    exclusions_block: exclusions.length > 0 ? exclusions.join('; ') : 'Не задано.',
    honest_audio_notice:
      'Это подготовленный пакет промптов для внешнего аудиогенератора. Прямая интеграция с Suno в v0.1 не реализована; аудиофайл ещё не сгенерирован.',
  };
}

export function exportProjectPromptPackText(bundle: CPSPUProjectBundle): string {
  const pack = buildExternalPromptPack(bundle);
  return [
    `=== CPSPU EXTERNAL PROMPT PACK (v0.1) ===`,
    `Проект: ${bundle.passport.title}`,
    `Тип: ${WORK_TYPE_LABELS[bundle.passport.work_type]}`,
    `Язык: ${LANGUAGE_LABELS[bundle.passport.language]}`,
    `Статус: ${PROJECT_STATUS_LABELS[bundle.passport.project_status]}`,
    ``,
    `[ВАЖНО]`,
    pack.honest_audio_notice,
    ``,
    `[STYLE & INSTRUMENTATION PROMPT]`,
    pack.style_prompt,
    ``,
    `[VOCAL CHARACTER DIRECTION]`,
    pack.vocal_direction,
    ``,
    `[LYRICS WITH SECTION MARKERS]`,
    pack.lyrics_block,
    ``,
    `[CONSTRAINTS & EXCLUSIONS]`,
    pack.exclusions_block,
    ``,
  ].join('\n');
}

export function exportProjectMarkdown(bundle: CPSPUProjectBundle): string {
  const latestLyrics = getLatestArtifactsByType<LyricsPayload>(bundle.artifacts, 'lyrics')[0];
  const latestMusic = getLatestArtifactsByType<MusicPassportPayload>(
    bundle.artifacts,
    'music_passport'
  )[0];
  const latestVocal = getLatestArtifactsByType<VocalProfilePayload>(
    bundle.artifacts,
    'vocal_profile'
  )[0];
  const latestChar = getLatestArtifactsByType<CharacterPassportPayload>(
    bundle.artifacts,
    'character_passport'
  )[0];
  const latestVisual = getLatestArtifactsByType<VisualPassportPayload>(
    bundle.artifacts,
    'visual_passport'
  )[0];
  const pack = buildExternalPromptPack(bundle);

  const lines: string[] = [
    `# ${bundle.passport.title}`,
    ``,
    `- **Тип произведения:** ${WORK_TYPE_LABELS[bundle.passport.work_type]}`,
    `- **Язык:** ${LANGUAGE_LABELS[bundle.passport.language]}`,
    `- **Статус проекта:** ${PROJECT_STATUS_LABELS[bundle.passport.project_status]}`,
    `- **Художественная цель:** ${bundle.passport.artistic_goal}`,
    `- **Аудитория:** ${bundle.passport.audience}`,
    ``,
    `## Творческий бриф`,
    `- **Сцена:** ${bundle.brief.scene}`,
    `- **Эмоциональный центр:** ${bundle.brief.emotional_center}`,
    `- **Перспектива:** ${bundle.brief.narrative_perspective}`,
    `- **Исключения:** ${bundle.brief.exclusions.join(', ') || '—'}`,
    ``,
    `## План задач (TaskPlan DAG)`,
    ...bundle.tasks.map(
      (t) => `- [${TASK_STATUS_LABELS[t.task_status]}] ${t.title} (\`${t.task_id}\`, ${t.domain_module})`
    ),
    ``,
  ];

  if (latestLyrics) {
    lines.push(`## Текст (версия v${latestLyrics.version}, ${ARTIFACT_STATUS_LABELS[latestLyrics.status]})`);
    lines.push(``);
    for (const s of latestLyrics.payload.sections) {
      lines.push(`### ${s.label} (\`${s.section_id}\`)`);
      lines.push(...s.lines);
      if (s.prosody_notes) lines.push(`> *Заметка просодии:* ${s.prosody_notes}`);
      lines.push(``);
    }
  }

  if (latestMusic) {
    lines.push(`## Музыкальный паспорт (v${latestMusic.version})`);
    lines.push(`- **Жанровая формула:** ${latestMusic.payload.genre_blend}`);
    lines.push(`- **Темп / размер / тональность:** ${latestMusic.payload.tempo_bpm_range} · ${latestMusic.payload.time_signature} · ${latestMusic.payload.key_or_mode}`);
    lines.push(`- **Инструменты:** ${latestMusic.payload.instrumentation.join(', ')}`);
    lines.push(`- **Логика переходов:** ${latestMusic.payload.genre_transitions_rationale}`);
    lines.push(``);
  }

  if (latestVocal && bundle.passport.work_type !== 'instrumental') {
    lines.push(`## Вокальный профиль (v${latestVocal.version} · ${latestVocal.payload.profile_name})`);
    lines.push(`- **Возраст / образ:** ${latestVocal.payload.physical_age_note}`);
    lines.push(`- **Подача:** ${latestVocal.payload.vocal_delivery_style}`);
    lines.push(`- **Тембр:** ${latestVocal.payload.register_and_timbre}`);
    lines.push(``);
  }

  if (latestChar) {
    lines.push(`## Паспорт персонажа: ${latestChar.payload.name}`);
    lines.push(`- **Роль:** ${latestChar.payload.role_or_archetype}`);
    lines.push(`- **Характер и голос:** ${latestChar.payload.voice_and_traits}`);
    lines.push(``);
  }

  if (latestVisual) {
    lines.push(`## Визуальный паспорт`);
    lines.push(`- **Концепция:** ${latestVisual.payload.visual_concept}`);
    lines.push(`- **Палитра:** ${latestVisual.payload.palette_notes}`);
    lines.push(``);
  }

  lines.push(`## Связность (CCL)`);
  lines.push(`- Активных якорей: ${bundle.anchors.filter((a) => a.status === 'active').length}`);
  lines.push(`- Связей: ${bundle.links.length} (нужна перепроверка: ${bundle.links.filter((l) => l.check_status === 'needs_recheck').length})`);
  for (const f of bundle.findings) {
    lines.push(
      `- [${f.intentional_tension ? 'intentional_tension' : f.severity}] ${f.message}${
        f.tension_rationale ? ` — *Обоснование:* ${f.tension_rationale}` : ''
      }`
    );
  }

  lines.push(``, `## Экспортный промпт-пакет`, `> ${pack.honest_audio_notice}`, ``, pack.style_prompt);

  return lines.join('\n');
}

export interface ImportValidationResult {
  valid: boolean;
  bundle?: CPSPUProjectBundle;
  errors: string[];
  warnings?: string[];
}

const SUPPORTED_FORMAT_VERSIONS = new Set(['0.1.0']);
const SUPPORTED_PASSPORT_SCHEMA_VERSIONS = new Set(['0.1']);
const VALID_WORK_TYPES = new Set([
  'song_new',
  'poem_to_song',
  'music_for_lyrics',
  'partial_revision',
  'instrumental',
  'multimedia',
]);
const VALID_LANGUAGES = new Set(['ru', 'uk', 'en', 'other']);
const VALID_PROJECT_STATUSES = new Set([
  'draft',
  'in_progress',
  'audio_pending',
  'in_review',
  'approved',
  'archived',
]);
const VALID_ARTIFACT_TYPES = new Set([
  'lyrics',
  'music_passport',
  'vocal_profile',
  'character_passport',
  'visual_passport',
  'poetic_review',
  'export_prompt_pack',
]);
const VALID_ARTIFACT_STATUSES = new Set(['draft', 'keep', 'approved', 'superseded']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1;
}

export function validateProjectBundle(parsed: unknown): ImportValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!isRecord(parsed)) {
    return { valid: false, errors: ['Корень файла должен быть JSON-объектом.'], warnings };
  }

  if (parsed.format !== 'cpspu-project') {
    errors.push('Поле "format" должно быть равно "cpspu-project".');
  }
  if (typeof parsed.format_version !== 'string' || !SUPPORTED_FORMAT_VERSIONS.has(parsed.format_version)) {
    errors.push(
      `Поле "format_version" отсутствует или не поддерживается (ожидается "0.1.0", получено: ${String(
        parsed.format_version ?? 'undefined'
      )}).`
    );
  }
  if (parsed.exported_at !== undefined && !isNonEmptyString(parsed.exported_at)) {
    errors.push('Поле "exported_at" должно быть непустой строкой ISO-даты.');
  }

  const passport = parsed.passport;
  if (!isRecord(passport) || !isNonEmptyString(passport.id) || !isNonEmptyString(passport.title)) {
    errors.push('Отсутствует корректный объект passport (непустые строки id, title).');
  } else {
    if (
      typeof passport.schema_version !== 'string' ||
      !SUPPORTED_PASSPORT_SCHEMA_VERSIONS.has(passport.schema_version)
    ) {
      errors.push('Поле "passport.schema_version" должно быть равно "0.1".');
    }
    if (typeof passport.work_type !== 'string' || !VALID_WORK_TYPES.has(passport.work_type)) {
      errors.push(`Недопустимое значение "passport.work_type": ${String(passport.work_type)}.`);
    }
    if (typeof passport.language !== 'string' || !VALID_LANGUAGES.has(passport.language)) {
      errors.push(`Недопустимое значение "passport.language": ${String(passport.language)}.`);
    }
    if (
      typeof passport.project_status !== 'string' ||
      !VALID_PROJECT_STATUSES.has(passport.project_status)
    ) {
      errors.push(
        `Недопустимое значение "passport.project_status": ${String(passport.project_status)}.`
      );
    }
    if (typeof passport.artistic_goal !== 'string' || typeof passport.audience !== 'string') {
      errors.push('Поля "passport.artistic_goal" и "passport.audience" должны быть строками.');
    }
    if (!Array.isArray(passport.constraints) || !Array.isArray(passport.done_criteria)) {
      errors.push('Поля "passport.constraints" и "passport.done_criteria" должны быть массивами.');
    }
  }

  const brief = parsed.brief;
  if (!isRecord(brief) || typeof brief.scene !== 'string') {
    errors.push('Отсутствует корректный объект brief (строковое поле scene).');
  } else {
    if (
      typeof brief.emotional_center !== 'string' ||
      typeof brief.narrative_perspective !== 'string'
    ) {
      errors.push('Поля "brief.emotional_center" и "brief.narrative_perspective" должны быть строками.');
    }
    if (!Array.isArray(brief.exclusions) || !Array.isArray(brief.style_options)) {
      errors.push('Поля "brief.exclusions" и "brief.style_options" должны быть массивами.');
    }
  }

  if (!Array.isArray(parsed.tasks)) {
    errors.push('Поле "tasks" должно быть массивом.');
  } else {
    let tasksStructOk = true;
    for (let i = 0; i < parsed.tasks.length; i++) {
      const task = parsed.tasks[i];
      if (!isRecord(task) || !isNonEmptyString(task.task_id) || !Array.isArray(task.depends_on)) {
        errors.push(`Некорректный элемент tasks[${i}] (ожидаются task_id и массив depends_on).`);
        tasksStructOk = false;
      }
    }
    if (tasksStructOk) {
      const dag = validateDag(parsed.tasks as CPSPUProjectBundle['tasks']);
      if (!dag.valid) {
        errors.push(...dag.errors);
      }
    }
  }

  const artifactIds = new Set<string>();
  if (!Array.isArray(parsed.artifacts)) {
    errors.push('Поле "artifacts" должно быть массивом.');
  } else {
    const seen = new Set<string>();
    for (let i = 0; i < parsed.artifacts.length; i++) {
      const a = parsed.artifacts[i];
      if (!isRecord(a)) {
        errors.push(`Некорректный элемент artifacts[${i}]: ожидается объект.`);
        continue;
      }
      if (!isNonEmptyString(a.artifact_id)) {
        errors.push(`Некорректный элемент artifacts[${i}]: отсутствует artifact_id.`);
        continue;
      }
      artifactIds.add(a.artifact_id);
      if (!isPositiveInteger(a.version)) {
        errors.push(`Некорректный элемент artifacts[${i}] (${a.artifact_id}): version должно быть целым >= 1.`);
        continue;
      }
      if (typeof a.artifact_type !== 'string' || !VALID_ARTIFACT_TYPES.has(a.artifact_type)) {
        errors.push(`Некорректный элемент artifacts[${i}] (${a.artifact_id}): недопустимый artifact_type.`);
      }
      if (typeof a.status !== 'string' || !VALID_ARTIFACT_STATUSES.has(a.status)) {
        errors.push(`Некорректный элемент artifacts[${i}] (${a.artifact_id}): недопустимый status.`);
      }
      if (typeof a.title !== 'string') {
        errors.push(`Некорректный элемент artifacts[${i}] (${a.artifact_id}): отсутствует строковый title.`);
      }
      if (!isRecord(a.payload) || !isRecord(a.provenance)) {
        errors.push(`Некорректный элемент artifacts[${i}] (${a.artifact_id}): требуются объекты payload и provenance.`);
      }
      const key = `${a.artifact_id}@v${a.version}`;
      if (seen.has(key)) {
        errors.push(`Дублирующаяся версия артефакта: ${key}`);
      }
      seen.add(key);
    }
  }

  if (!Array.isArray(parsed.anchors)) {
    errors.push('Поле "anchors" должно быть массивом.');
  } else {
    for (let i = 0; i < parsed.anchors.length; i++) {
      const anchor = parsed.anchors[i];
      if (
        !isRecord(anchor) ||
        !isNonEmptyString(anchor.anchor_id) ||
        !isPositiveInteger(anchor.version) ||
        typeof anchor.title !== 'string' ||
        typeof anchor.statement !== 'string' ||
        (anchor.status !== 'active' && anchor.status !== 'superseded')
      ) {
        errors.push(`Некорректный элемент anchors[${i}].`);
      }
    }
  }

  if (!Array.isArray(parsed.links)) {
    errors.push('Поле "links" должно быть массивом.');
  } else {
    for (let i = 0; i < parsed.links.length; i++) {
      const link = parsed.links[i];
      if (
        !isRecord(link) ||
        !isNonEmptyString(link.link_id) ||
        !isNonEmptyString(link.source_artifact_id) ||
        !isNonEmptyString(link.target_artifact_id)
      ) {
        errors.push(`Некорректный элемент links[${i}].`);
        continue;
      }
      if (Array.isArray(parsed.artifacts)) {
        if (!artifactIds.has(link.source_artifact_id)) {
          warnings.push(
            `Связь "${link.link_id}": исходный артефакт "${link.source_artifact_id}" не найден в списке артефактов проекта.`
          );
        }
        if (!artifactIds.has(link.target_artifact_id)) {
          warnings.push(
            `Связь "${link.link_id}": целевой артефакт "${link.target_artifact_id}" не найден в списке артефактов проекта.`
          );
        }
      }
    }
  }

  if (!Array.isArray(parsed.findings)) {
    errors.push('Поле "findings" должно быть массивом.');
  } else {
    for (let i = 0; i < parsed.findings.length; i++) {
      const f = parsed.findings[i];
      if (!isRecord(f) || !isNonEmptyString(f.finding_id) || typeof f.message !== 'string') {
        errors.push(`Некорректный элемент findings[${i}].`);
        continue;
      }
      const rationale = typeof f.tension_rationale === 'string' ? f.tension_rationale : '';
      if (f.intentional_tension && !rationale.trim()) {
        errors.push(`Находка "${f.finding_id}" помечена intentional_tension без tension_rationale.`);
      }
    }
  }

  if (!Array.isArray(parsed.events)) {
    errors.push('Поле "events" должно быть массивом.');
  } else {
    for (let i = 0; i < parsed.events.length; i++) {
      const ev = parsed.events[i];
      if (
        !isRecord(ev) ||
        !isNonEmptyString(ev.event_id) ||
        !isNonEmptyString(ev.timestamp) ||
        !isNonEmptyString(ev.event_type)
      ) {
        errors.push(`Некорректный элемент events[${i}].`);
      }
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, warnings };
  }

  return {
    valid: true,
    bundle: parsed as unknown as CPSPUProjectBundle,
    errors: [],
    warnings,
  };
}

export function validateAndParseImportJson(rawJson: string): ImportValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    return {
      valid: false,
      errors: [`Невалидный JSON: ${err instanceof Error ? err.message : 'ошибка синтаксиса'}`],
      warnings: [],
    };
  }
  return validateProjectBundle(parsed);
}

