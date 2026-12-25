import { DeterministicLineCheck, LanguageCode, LyricSection } from './types';

export interface LanguageProsodyAdapter {
  language: LanguageCode;
  label: string;
  sourceStatus: 'built_in_rules' | 'external_connected';
  sourceNote: string;
  runDeterministicChecks(sections: LyricSection[]): DeterministicLineCheck[];
  getPromptGuidelines(): string;
}

const VOWELS: Record<LanguageCode, RegExp> = {
  ru: /[аеёиоуыэюя]/gi,
  uk: /[аеєиіїоуюя]/gi,
  en: /[aeiouy]+/gi,
  other: /[аеёєиіїоуыэюяaeiouy]/gi,
};

const RU_CLERICAL_MARKERS = [
  'данный',
  'является',
  'осуществлять',
  'в рамках',
  'производить',
  'посредством',
  'надлежащий',
];

const UK_CALQUE_MARKERS = [
  'являється',
  'приймати участь',
  'самий кращий',
  'на рахунок',
  'в кінці кінців',
  'даний',
  'міроприємство',
  'співпадати',
];

export function estimateSyllables(line: string, language: LanguageCode): number {
  const cleaned = line.replace(/\[[^\]]*\]/g, '').trim();
  if (!cleaned) return 0;
  const regex = VOWELS[language] ?? VOWELS.other;
  const matches = cleaned.match(regex);
  return matches ? matches.length : 0;
}

function checkSectionBase(
  section: LyricSection,
  language: LanguageCode,
  markers: string[],
  markerLabel: string
): DeterministicLineCheck {
  const nonEmptyLines = section.lines.filter((l) => l.trim().length > 0);
  const syllable_counts = nonEmptyLines.map((line) => estimateSyllables(line, language));
  const notes: string[] = [];

  if (nonEmptyLines.length === 0) {
    notes.push('Секция пуста.');
  }

  // Detect extreme syllable length jumps inside the same section (factual note, not a score)
  if (syllable_counts.length >= 2) {
    const min = Math.min(...syllable_counts);
    const max = Math.max(...syllable_counts);
    if (max - min >= 6 && max >= 14) {
      notes.push(
        `Заметный разброс слогов в секции (${min}–${max}): проверьте точки дыхания и соответствие темпу.`
      );
    }
  }

  // Detect long unbroken lines
  nonEmptyLines.forEach((line, idx) => {
    const syl = syllable_counts[idx];
    if (syl > 16) {
      notes.push(`Строка ${idx + 1} длинная (${syl} ориентир. слогов) — стоит проверить дыхание.`);
    }
    const lower = line.toLowerCase();
    for (const marker of markers) {
      if (lower.includes(marker)) {
        notes.push(`Строка ${idx + 1}: замечена конструкция «${marker}» (${markerLabel}).`);
      }
    }
  });

  // Check duplicate consecutive lines when not a chorus
  if (section.kind !== 'chorus' && nonEmptyLines.length >= 2) {
    for (let i = 1; i < nonEmptyLines.length; i++) {
      if (nonEmptyLines[i].trim().toLowerCase() === nonEmptyLines[i - 1].trim().toLowerCase()) {
        notes.push(`Строки ${i} и ${i + 1} полностью совпадают (проверьте, задуман ли повтор).`);
      }
    }
  }

  if (notes.length === 0 && nonEmptyLines.length > 0) {
    notes.push('Базовые структурные замечания не обнаружены.');
  }

  return {
    section_id: section.section_id,
    label: section.label,
    line_count: nonEmptyLines.length,
    syllable_counts,
    notes,
  };
}

const ADAPTERS: Record<LanguageCode, LanguageProsodyAdapter> = {
  ru: {
    language: 'ru',
    label: 'Русский (встроенные правила)',
    sourceStatus: 'built_in_rules',
    sourceNote: 'Детерминированный подсчёт слогов и проверка канцеляризмов (принципы SONG_LYRIC_PROSODY_V1).',
    runDeterministicChecks(sections) {
      return sections.map((s) =>
        checkSectionBase(s, 'ru', RU_CLERICAL_MARKERS, 'возможный канцеляризм')
      );
    },
    getPromptGuidelines() {
      return [
        'Язык текста: русский.',
        'Опирайся на принципы SONG_LYRIC_PROSODY_V1: естественный разговорно-поэтический синтаксис, отказ от канцеляризмов и искусственных инверсий ради рифмы.',
        'Отдельно оценивай: (1) формальный уровень (размер, рифма, слоги), (2) речевой (произносимость, точки дыхания), (3) художественный (развитие образов и эмоции).',
        'Не ставь числовых баллов или процентов качества.',
      ].join(' ');
    },
  },
  uk: {
    language: 'uk',
    label: 'Українська (вбудовані правила)',
    sourceStatus: 'built_in_rules',
    sourceNote:
      'Встроенные базовые проверки (репозиторий Ukrainian-Poetry-Studio пока не подключён — внешний словарный анализ ударений недоступен).',
    runDeterministicChecks(sections) {
      return sections.map((s) =>
        checkSectionBase(s, 'uk', UK_CALQUE_MARKERS, 'возможная калька/русизм')
      );
    },
    getPromptGuidelines() {
      return [
        'Мова тексту: українська. НЕ перекладай дослівно російські конструкції.',
        'Перевіряй природність української мови, милозвучність (чергування у/в, і/й/та), відсутність кальок/русизмів та природний порядок слів.',
        'Окремо коментуй: (1) формальний рівень (ритм, рима, склади), (2) мовленнєвий (вимовність, дихання, милозвучність), (3) художній (цілісність образів).',
        'Не став числових балів чи відсотків.',
      ].join(' ');
    },
  },
  en: {
    language: 'en',
    label: 'English (built-in rules)',
    sourceStatus: 'built_in_rules',
    sourceNote: 'Basic line/syllable group estimation and structural notes.',
    runDeterministicChecks(sections) {
      return sections.map((s) => checkSectionBase(s, 'en', [], 'style check'));
    },
    getPromptGuidelines() {
      return 'Language: English. Focus on singable stress patterns, natural phrasing, breath points, and image progression. Do not assign numerical quality scores.';
    },
  },
  other: {
    language: 'other',
    label: 'Универсальный адаптер',
    sourceStatus: 'built_in_rules',
    sourceNote: 'Базовые проверки структуры секций и длины строк.',
    runDeterministicChecks(sections) {
      return sections.map((s) => checkSectionBase(s, 'other', [], 'style check'));
    },
    getPromptGuidelines() {
      return 'Analyze lyric singability, breath points, structural clarity, and image coherence in the original language. Do not output numerical scores.';
    },
  },
};

export function getProsodyAdapter(language: LanguageCode): LanguageProsodyAdapter {
  return ADAPTERS[language] ?? ADAPTERS.other;
}

export function diffLyricsSections(
  prevSections: LyricSection[],
  nextSections: LyricSection[]
): string[] {
  const prevMap = new Map(prevSections.map((s) => [s.section_id, s]));
  const nextMap = new Map(nextSections.map((s) => [s.section_id, s]));
  const changed = new Set<string>();

  for (const [id, next] of nextMap.entries()) {
    const prev = prevMap.get(id);
    if (!prev) {
      changed.add(id);
      continue;
    }
    const prevSerialized = JSON.stringify({
      kind: prev.kind,
      label: prev.label,
      lines: prev.lines,
      breath_marks: prev.breath_marks ?? [],
    });
    const nextSerialized = JSON.stringify({
      kind: next.kind,
      label: next.label,
      lines: next.lines,
      breath_marks: next.breath_marks ?? [],
    });
    if (prevSerialized !== nextSerialized) {
      changed.add(id);
    }
  }

  for (const id of prevMap.keys()) {
    if (!nextMap.has(id)) {
      changed.add(id);
    }
  }

  return [...changed];
}
