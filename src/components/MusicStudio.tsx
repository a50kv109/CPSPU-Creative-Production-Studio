import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { getLatestArtifactsByType } from '../core/artifacts';
import {
  AIStatusInfo,
  CharacterPassportPayload,
  CPSPUProjectBundle,
  DramaturgySegment,
  MusicPassportPayload,
  VisualPassportPayload,
  VocalProfilePayload,
} from '../core/types';
import { requestAudioGenerationCheck } from '../services/aiClient';
import { MultimediaSection } from './MultimediaSection';

interface MusicStudioProps {
  project: CPSPUProjectBundle;
  aiStatus: AIStatusInfo | null;
  onSaveMusicPassport: (payload: MusicPassportPayload, reason: string) => void;
  onSaveVocalProfile: (payload: VocalProfilePayload, reason: string) => void;
  onSaveCharacter: (payload: CharacterPassportPayload, reason: string) => void;
  onSaveVisual: (payload: VisualPassportPayload, reason: string) => void;
  onOpenExport: () => void;
}

const DEFAULT_MUSIC: MusicPassportPayload = {
  genre_blend: '',
  tempo_bpm_range: '',
  time_signature: '4/4',
  key_or_mode: '',
  density_profile: '',
  tension_curve: '',
  instrumentation: [],
  dramaturgy_segments: [],
  genre_transitions_rationale: '',
  exclusions: [],
};

const DEFAULT_VOCAL: VocalProfilePayload = {
  profile_name: '',
  character_ref: '',
  physical_age_note: '',
  vocal_delivery_style: '',
  register_and_timbre: '',
  articulation_and_breathing: '',
  emotional_arc: '',
  exclusions: [],
};

export function MusicStudio({
  project,
  aiStatus,
  onSaveMusicPassport,
  onSaveVocalProfile,
  onSaveCharacter,
  onSaveVisual,
  onOpenExport,
}: MusicStudioProps) {
  const isInstrumental = project.passport.work_type === 'instrumental';
  const latestMusic = getLatestArtifactsByType<MusicPassportPayload>(
    project.artifacts,
    'music_passport'
  )[0];
  const latestVocal = getLatestArtifactsByType<VocalProfilePayload>(
    project.artifacts,
    'vocal_profile'
  )[0];
  const latestChar = getLatestArtifactsByType<CharacterPassportPayload>(
    project.artifacts,
    'character_passport'
  )[0];
  const latestVisual = getLatestArtifactsByType<VisualPassportPayload>(
    project.artifacts,
    'visual_passport'
  )[0];

  const [music, setMusic] = useState<MusicPassportPayload>(latestMusic?.payload ?? DEFAULT_MUSIC);
  const [instrumentsText, setInstrumentsText] = useState(
    (latestMusic?.payload.instrumentation ?? []).join(', ')
  );
  const [vocal, setVocal] = useState<VocalProfilePayload>(latestVocal?.payload ?? DEFAULT_VOCAL);
  const [audioCheckMsg, setAudioCheckMsg] = useState('');
  const [audioChecking, setAudioChecking] = useState(false);

  useEffect(() => {
    const m = latestMusic?.payload ?? DEFAULT_MUSIC;
    setMusic(m);
    setInstrumentsText(m.instrumentation.join(', '));
    setVocal(latestVocal?.payload ?? DEFAULT_VOCAL);
    setAudioCheckMsg('');
  }, [project.passport.id, latestMusic?.version, latestVocal?.version]);

  const addSegment = () => {
    const next: DramaturgySegment = {
      id: `seg_${Date.now().toString(36)}`,
      section_ref: `section_${music.dramaturgy_segments.length + 1}`,
      genre_or_texture: '',
      energy_level: 'low',
      transition_note: '',
    };
    setMusic({ ...music, dramaturgy_segments: [...music.dramaturgy_segments, next] });
  };

  const updateSegment = (idx: number, patch: Partial<DramaturgySegment>) => {
    setMusic({
      ...music,
      dramaturgy_segments: music.dramaturgy_segments.map((s, i) =>
        i === idx ? { ...s, ...patch } : s
      ),
    });
  };

  const handleSaveMusic = () => {
    const instrumentation = instrumentsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    onSaveMusicPassport({ ...music, instrumentation }, 'Обновлён музыкальный паспорт (MUS-MCG)');
  };

  const handleCheckAudio = async () => {
    setAudioChecking(true);
    try {
      const res = await requestAudioGenerationCheck();
      setAudioCheckMsg(`Статус: ${res.status}. ${res.error}`);
    } finally {
      setAudioChecking(false);
    }
  };

  return (
    <div className="max-w-5xl space-y-10">
      <header className="space-y-2 pb-6 border-b border-hairline">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
          <span>MUS-MCG & Dramaturgy</span>
          <span aria-hidden="true">·</span>
          <span>{isInstrumental ? 'Инструментал (вокал отключён)' : 'AAM-V3 вокальный паспорт'}</span>
          <span aria-hidden="true">·</span>
          <span className="text-amber-700 font-medium">
            Аудиогенератор: {aiStatus?.audio.status ?? 'unavailable'}
          </span>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Music Studio</h1>
        <p className="text-sm text-muted max-w-2xl">
          Описывает характер звучания, кривую драматургии и вокальный профиль отдельно от возраста персонажа — и честно фиксирует отсутствие подключённого аудиогенератора.
        </p>
      </header>

      <section className="p-5 bg-amber-50/70 border border-amber-200 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <p className="text-sm font-medium text-amber-950">
            Аудиогенерация недоступна в v0.1 (AudioAdapter: unavailable)
          </p>
          <p className="text-xs text-amber-900 leading-relaxed">
            {aiStatus?.audio.reason ??
              'Прямая интеграция с Suno не реализована. CPSPU не имитирует созданный трек текстовым описанием — вместо этого формируется готовый Prompt Pack.'}
          </p>
          {audioCheckMsg && (
            <p className="text-xs font-mono text-amber-950 pt-1">{audioCheckMsg}</p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={audioChecking}
            onClick={handleCheckAudio}
            className="px-3.5 py-2 text-xs font-medium text-amber-950 border border-amber-300 hover:bg-amber-100 rounded-md transition-colors whitespace-nowrap"
          >
            {audioChecking ? 'Проверка...' : 'Проверить статус'}
          </button>
          <button
            type="button"
            onClick={onOpenExport}
            className="px-3.5 py-2 text-xs font-medium text-white bg-accent hover:bg-accent-hover rounded-md transition-colors whitespace-nowrap"
          >
            Открыть Prompt Pack
          </button>
        </div>
      </section>

      <section className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-ink">
            01. Музыкальный паспорт и драматургия
          </h2>
          {latestMusic && (
            <span className="font-mono text-xs text-muted tabular-nums">
              версия v{latestMusic.version}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label htmlFor="m-genre" className="block text-xs font-medium text-muted mb-1">
              Жанровая формула и характер
            </label>
            <input
              id="m-genre"
              type="text"
              value={music.genre_blend}
              onChange={(e) => setMusic({ ...music, genre_blend: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-surface border border-hairline rounded-md"
            />
          </div>
          <div>
            <label htmlFor="m-tempo" className="block text-xs font-medium text-muted mb-1">
              Темп (BPM)
            </label>
            <input
              id="m-tempo"
              type="text"
              value={music.tempo_bpm_range}
              onChange={(e) => setMusic({ ...music, tempo_bpm_range: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-surface border border-hairline rounded-md font-mono"
            />
          </div>
          <div className="grid grid-cols-[96px_1fr] gap-3">
            <div>
              <label htmlFor="m-meter" className="block text-xs font-medium text-muted mb-1">
                Размер
              </label>
              <input
                id="m-meter"
                type="text"
                value={music.time_signature}
                onChange={(e) => setMusic({ ...music, time_signature: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-surface border border-hairline rounded-md font-mono"
              />
            </div>
            <div>
              <label htmlFor="m-key" className="block text-xs font-medium text-muted mb-1">
                Тональность / лад
              </label>
              <input
                id="m-key"
                type="text"
                value={music.key_or_mode}
                onChange={(e) => setMusic({ ...music, key_or_mode: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-surface border border-hairline rounded-md"
              />
            </div>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="m-density" className="block text-xs font-medium text-muted mb-1">
              Плотность аранжировки
            </label>
            <input
              id="m-density"
              type="text"
              value={music.density_profile}
              onChange={(e) => setMusic({ ...music, density_profile: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-surface border border-hairline rounded-md"
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="m-tension" className="block text-xs font-medium text-muted mb-1">
              Кривая напряжения
            </label>
            <input
              id="m-tension"
              type="text"
              value={music.tension_curve}
              onChange={(e) => setMusic({ ...music, tension_curve: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-surface border border-hairline rounded-md"
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="m-inst" className="block text-xs font-medium text-muted mb-1">
              Инструменты (через запятую)
            </label>
            <input
              id="m-inst"
              type="text"
              value={instrumentsText}
              onChange={(e) => setInstrumentsText(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-surface border border-hairline rounded-md"
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="m-trans" className="block text-xs font-medium text-muted mb-1">
              Обоснование жанровых переходов (защита от «пинг-понга»)
            </label>
            <textarea
              id="m-trans"
              rows={2}
              value={music.genre_transitions_rationale}
              onChange={(e) =>
                setMusic({ ...music, genre_transitions_rationale: e.target.value })
              }
              className="w-full px-3 py-2 text-sm bg-surface border border-hairline rounded-md"
            />
          </div>
        </div>

        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-medium text-muted">
              Сегменты формы (MUSICAL_DRAMATURGY_PROFILE_V1)
            </h3>
            <button
              type="button"
              onClick={addSegment}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-ink bg-subtle hover:bg-hairline rounded-md whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Добавить сегмент
            </button>
          </div>
          <div className="bg-surface border border-hairline rounded-md divide-y divide-hairline">
            {music.dramaturgy_segments.length === 0 && (
              <p className="p-4 text-xs text-muted">Сегменты формы пока не заданы.</p>
            )}
            {music.dramaturgy_segments.map((seg, idx) => (
              <div
                key={seg.id}
                className="p-3.5 grid grid-cols-1 md:grid-cols-[120px_1fr_130px_1.2fr_auto] gap-2.5 items-center"
              >
                <input
                  type="text"
                  aria-label="Секция"
                  value={seg.section_ref}
                  onChange={(e) => updateSegment(idx, { section_ref: e.target.value })}
                  className="font-mono text-xs bg-canvas border border-hairline rounded px-2 py-1.5"
                />
                <input
                  type="text"
                  aria-label="Фактура / жанр"
                  placeholder="Фактура / жанр"
                  value={seg.genre_or_texture}
                  onChange={(e) => updateSegment(idx, { genre_or_texture: e.target.value })}
                  className="text-xs bg-canvas border border-hairline rounded px-2.5 py-1.5"
                />
                <select
                  aria-label="Уровень энергии"
                  value={seg.energy_level}
                  onChange={(e) =>
                    updateSegment(idx, {
                      energy_level: e.target.value as DramaturgySegment['energy_level'],
                    })
                  }
                  className="text-xs bg-canvas border border-hairline rounded px-2 py-1.5"
                >
                  <option value="sparse">sparse</option>
                  <option value="low">low</option>
                  <option value="rising">rising</option>
                  <option value="peak">peak</option>
                  <option value="release">release</option>
                </select>
                <input
                  type="text"
                  aria-label="Комментарий перехода"
                  placeholder="Зачем нужен переход"
                  value={seg.transition_note}
                  onChange={(e) => updateSegment(idx, { transition_note: e.target.value })}
                  className="text-xs bg-canvas border border-hairline rounded px-2.5 py-1.5"
                />
                <button
                  type="button"
                  aria-label={`Удалить сегмент ${seg.section_ref}`}
                  onClick={() =>
                    setMusic({
                      ...music,
                      dramaturgy_segments: music.dramaturgy_segments.filter((_, i) => i !== idx),
                    })
                  }
                  className="p-1 text-muted hover:text-red-700"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleSaveMusic}
          className="px-4 py-2 text-xs font-medium text-white bg-accent hover:bg-accent-hover rounded-md transition-colors whitespace-nowrap"
        >
          Сохранить версию музыкального паспорта
        </button>
      </section>

      {!isInstrumental && (
        <section className="space-y-5 pt-8 border-t border-hairline">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-ink">
              02. Вокальный профиль персонажа (AAM-V3)
            </h2>
            {latestVocal && (
              <span className="font-mono text-xs text-muted tabular-nums">
                версия v{latestVocal.version}
              </span>
            )}
          </div>
          <p className="text-xs text-muted">
            Физический возраст персонажа и вокально-эмоциональная подача хранятся раздельно.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="v-name" className="block text-xs font-medium text-muted mb-1">
                Название профиля
              </label>
              <input
                id="v-name"
                type="text"
                value={vocal.profile_name}
                onChange={(e) => setVocal({ ...vocal, profile_name: e.target.value })}
                placeholder="Например: ALICE_VOCAL_CHARACTER_PROFILE_V1"
                className="w-full px-3 py-2 text-sm bg-surface border border-hairline rounded-md font-mono"
              />
            </div>
            <div>
              <label htmlFor="v-age" className="block text-xs font-medium text-muted mb-1">
                Физический возраст / образ персонажа
              </label>
              <input
                id="v-age"
                type="text"
                value={vocal.physical_age_note}
                onChange={(e) => setVocal({ ...vocal, physical_age_note: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-surface border border-hairline rounded-md"
              />
            </div>
            <div>
              <label htmlFor="v-delivery" className="block text-xs font-medium text-muted mb-1">
                Вокально-эмоциональная подача
              </label>
              <input
                id="v-delivery"
                type="text"
                value={vocal.vocal_delivery_style}
                onChange={(e) => setVocal({ ...vocal, vocal_delivery_style: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-surface border border-hairline rounded-md"
              />
            </div>
            <div>
              <label htmlFor="v-timbre" className="block text-xs font-medium text-muted mb-1">
                Регистр и тембр
              </label>
              <input
                id="v-timbre"
                type="text"
                value={vocal.register_and_timbre}
                onChange={(e) => setVocal({ ...vocal, register_and_timbre: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-surface border border-hairline rounded-md"
              />
            </div>
            <div>
              <label htmlFor="v-artic" className="block text-xs font-medium text-muted mb-1">
                Дикция и дыхание
              </label>
              <input
                id="v-artic"
                type="text"
                value={vocal.articulation_and_breathing}
                onChange={(e) =>
                  setVocal({ ...vocal, articulation_and_breathing: e.target.value })
                }
                className="w-full px-3 py-2 text-sm bg-surface border border-hairline rounded-md"
              />
            </div>
            <div>
              <label htmlFor="v-arc" className="block text-xs font-medium text-muted mb-1">
                Эмоциональная дуга
              </label>
              <input
                id="v-arc"
                type="text"
                value={vocal.emotional_arc}
                onChange={(e) => setVocal({ ...vocal, emotional_arc: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-surface border border-hairline rounded-md"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSaveVocalProfile(vocal, 'Обновлён вокальный профиль (AAM-V3)')}
            className="px-4 py-2 text-xs font-medium text-ink bg-subtle hover:bg-hairline rounded-md transition-colors whitespace-nowrap"
          >
            Сохранить версию вокального профиля
          </button>
        </section>
      )}

      <MultimediaSection
        character={latestChar?.payload}
        visual={latestVisual?.payload}
        onSaveCharacter={onSaveCharacter}
        onSaveVisual={onSaveVisual}
      />
    </div>
  );
}
