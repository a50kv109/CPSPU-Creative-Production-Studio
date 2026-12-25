import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import {
  LANGUAGE_LABELS,
  LanguageCode,
  WORK_TYPE_LABELS,
  WorkType,
} from '../core/types';
import { Modal } from './ui/Modal';

interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (input: {
    title: string;
    language: LanguageCode;
    work_type: WorkType;
    artistic_goal: string;
    audience: string;
  }) => void;
}

export function NewProjectModal({ open, onClose, onCreate }: NewProjectModalProps) {
  const [title, setTitle] = useState('');
  const [language, setLanguage] = useState<LanguageCode>('ru');
  const [workType, setWorkType] = useState<WorkType>('song_new');
  const [artisticGoal, setArtisticGoal] = useState('');
  const [audience, setAudience] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Укажите название произведения.');
      return;
    }
    onCreate({
      title: title.trim(),
      language,
      work_type: workType,
      artistic_goal: artisticGoal.trim(),
      audience: audience.trim(),
    });
    setTitle('');
    setArtisticGoal('');
    setAudience('');
    setError('');
    onClose();
  };

  return (
    <Modal open={open} title="Новый проект CPSPU" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="new-proj-title" className="block text-xs font-medium text-muted mb-1.5">
            Название произведения *
          </label>
          <input
            id="new-proj-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError('');
            }}
            placeholder="Например: Утренний маяк"
            className="w-full px-3 py-2 text-sm bg-canvas border border-hairline rounded-md text-ink"
          />
          {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="new-proj-type" className="block text-xs font-medium text-muted mb-1.5">
              Тип сценария (адаптирует DAG)
            </label>
            <select
              id="new-proj-type"
              value={workType}
              onChange={(e) => setWorkType(e.target.value as WorkType)}
              className="w-full px-3 py-2 text-sm bg-canvas border border-hairline rounded-md text-ink"
            >
              {(Object.keys(WORK_TYPE_LABELS) as WorkType[]).map((wt) => (
                <option key={wt} value={wt}>
                  {WORK_TYPE_LABELS[wt]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="new-proj-lang" className="block text-xs font-medium text-muted mb-1.5">
              Основной язык текста
            </label>
            <select
              id="new-proj-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              className="w-full px-3 py-2 text-sm bg-canvas border border-hairline rounded-md text-ink"
            >
              {(Object.keys(LANGUAGE_LABELS) as LanguageCode[]).map((lang) => (
                <option key={lang} value={lang}>
                  {LANGUAGE_LABELS[lang]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="new-proj-goal" className="block text-xs font-medium text-muted mb-1.5">
            Художественная цель
          </label>
          <textarea
            id="new-proj-goal"
            rows={2}
            value={artisticGoal}
            onChange={(e) => setArtisticGoal(e.target.value)}
            placeholder="Какую эмоцию или образ должно удержать произведение?"
            className="w-full px-3 py-2 text-sm bg-canvas border border-hairline rounded-md text-ink"
          />
        </div>

        <div>
          <label htmlFor="new-proj-aud" className="block text-xs font-medium text-muted mb-1.5">
            Аудитория
          </label>
          <input
            id="new-proj-aud"
            type="text"
            value={audience}
            onChange={(e) => setAudience(e.target.value)}
            placeholder="Семейная аудитория, ценители акустики..."
            className="w-full px-3 py-2 text-sm bg-canvas border border-hairline rounded-md text-ink"
          />
        </div>

        {workType === 'instrumental' && (
          <p className="text-xs text-muted bg-subtle border border-hairline rounded-md px-3 py-2">
            Для сценария «Инструментальная заставка» задачи текста, поэтического ревью и вокального профиля будут автоматически помечены как «Неприменимо».
          </p>
        )}

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-hairline">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-muted hover:text-ink transition-colors whitespace-nowrap shrink-0"
          >
            Отмена
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-accent hover:bg-accent-hover rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Создать проект
          </button>
        </div>
      </form>
    </Modal>
  );
}
