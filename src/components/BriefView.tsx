import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  CPSPUProjectBundle,
  CreativeBrief,
  LANGUAGE_LABELS,
  LanguageCode,
  ProjectPassport,
  WORK_TYPE_LABELS,
} from '../core/types';
import { ProjectStatusText } from './ui/StatusText';

interface BriefViewProps {
  project: CPSPUProjectBundle;
  onUpdatePassport: (patch: Partial<ProjectPassport>) => void;
  onUpdateBrief: (patch: Partial<CreativeBrief>) => void;
}

export function BriefView({ project, onUpdatePassport, onUpdateBrief }: BriefViewProps) {
  const { passport, brief } = project;
  const [newConstraint, setNewConstraint] = useState('');
  const [newDoneCriterion, setNewDoneCriterion] = useState('');
  const [newExclusion, setNewExclusion] = useState('');
  const [newStyleLabel, setNewStyleLabel] = useState('');
  const [newStyleDesc, setNewStyleDesc] = useState('');

  const addConstraint = () => {
    const val = newConstraint.trim();
    if (!val) return;
    onUpdatePassport({ constraints: [...passport.constraints, val] });
    setNewConstraint('');
  };

  const addCriterion = () => {
    const val = newDoneCriterion.trim();
    if (!val) return;
    onUpdatePassport({ done_criteria: [...passport.done_criteria, val] });
    setNewDoneCriterion('');
  };

  const addExclusion = () => {
    const val = newExclusion.trim();
    if (!val) return;
    onUpdateBrief({ exclusions: [...brief.exclusions, val] });
    setNewExclusion('');
  };

  const addStyleOption = () => {
    const label = newStyleLabel.trim();
    if (!label) return;
    const id = `style_${Date.now().toString(36)}`;
    onUpdateBrief({
      style_options: [
        ...brief.style_options,
        {
          id,
          label,
          description: newStyleDesc.trim(),
          mood_tags: [],
          references: [],
        },
      ],
      selected_style_ref: brief.selected_style_ref ?? id,
    });
    setNewStyleLabel('');
    setNewStyleDesc('');
  };

  return (
    <div className="max-w-4xl space-y-10">
      <header className="space-y-2 pb-6 border-b border-hairline">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
          <span>{WORK_TYPE_LABELS[passport.work_type]}</span>
          <span aria-hidden="true">·</span>
          <span>{LANGUAGE_LABELS[passport.language]}</span>
          <span aria-hidden="true">·</span>
          <ProjectStatusText status={passport.project_status} />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          Паспорт проекта и творческий бриф
        </h1>
        <p className="text-sm text-muted max-w-2xl">
          Удерживает художественный замысел до генерации. Заполняйте только то, что действительно направляет произведение — лишней обязательности нет.
        </p>
      </header>

      <section className="space-y-5">
        <h2 className="text-base font-semibold text-ink">01. Паспорт произведения</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label htmlFor="passport-title" className="block text-xs font-medium text-muted mb-1.5">
              Название
            </label>
            <input
              id="passport-title"
              type="text"
              value={passport.title}
              onChange={(e) => onUpdatePassport({ title: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-surface border border-hairline rounded-md text-ink"
            />
          </div>
          <div>
            <label htmlFor="passport-language" className="block text-xs font-medium text-muted mb-1.5">
              Язык произведения
            </label>
            <select
              id="passport-language"
              value={passport.language}
              onChange={(e) => onUpdatePassport({ language: e.target.value as LanguageCode })}
              className="w-full px-3 py-2 text-sm bg-surface border border-hairline rounded-md text-ink"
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
          <label htmlFor="passport-goal" className="block text-xs font-medium text-muted mb-1.5">
            Художественная цель
          </label>
          <textarea
            id="passport-goal"
            rows={2}
            value={passport.artistic_goal}
            onChange={(e) => onUpdatePassport({ artistic_goal: e.target.value })}
            className="w-full px-3 py-2 text-sm bg-surface border border-hairline rounded-md text-ink leading-relaxed"
          />
        </div>

        <div>
          <label htmlFor="passport-audience" className="block text-xs font-medium text-muted mb-1.5">
            Аудитория
          </label>
          <input
            id="passport-audience"
            type="text"
            value={passport.audience}
            onChange={(e) => onUpdatePassport({ audience: e.target.value })}
            className="w-full px-3 py-2 text-sm bg-surface border border-hairline rounded-md text-ink"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          <div className="space-y-2.5">
            <h3 className="text-xs font-medium text-muted">Ограничения (constraints)</h3>
            <ul className="divide-y divide-hairline border-t border-b border-hairline">
              {passport.constraints.length === 0 && (
                <li className="py-2.5 text-xs text-muted">Ограничения не добавлены.</li>
              )}
              {passport.constraints.map((item, idx) => (
                <li key={`${item}-${idx}`} className="flex items-center justify-between gap-2 py-2 text-sm text-ink">
                  <span>{item}</span>
                  <button
                    type="button"
                    aria-label={`Удалить ограничение "${item}"`}
                    onClick={() =>
                      onUpdatePassport({
                        constraints: passport.constraints.filter((_, i) => i !== idx),
                      })
                    }
                    className="p-1 text-muted hover:text-red-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <input
                type="text"
                value={newConstraint}
                onChange={(e) => setNewConstraint(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addConstraint();
                  }
                }}
                placeholder="Добавить ограничение"
                className="flex-1 px-3 py-1.5 text-xs bg-surface border border-hairline rounded-md"
              />
              <button
                type="button"
                onClick={addConstraint}
                className="px-3 py-1.5 text-xs font-medium text-ink bg-subtle hover:bg-hairline rounded-md whitespace-nowrap shrink-0"
              >
                Добавить
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-medium text-muted">Критерии готовности (done criteria)</h3>
            <ul className="divide-y divide-hairline border-t border-b border-hairline">
              {passport.done_criteria.length === 0 && (
                <li className="py-2.5 text-xs text-muted">Критерии пока не заданы.</li>
              )}
              {passport.done_criteria.map((item, idx) => (
                <li key={`${item}-${idx}`} className="flex items-center justify-between gap-2 py-2 text-sm text-ink">
                  <span>{item}</span>
                  <button
                    type="button"
                    aria-label={`Удалить критерий "${item}"`}
                    onClick={() =>
                      onUpdatePassport({
                        done_criteria: passport.done_criteria.filter((_, i) => i !== idx),
                      })
                    }
                    className="p-1 text-muted hover:text-red-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <input
                type="text"
                value={newDoneCriterion}
                onChange={(e) => setNewDoneCriterion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCriterion();
                  }
                }}
                placeholder="Добавить критерий"
                className="flex-1 px-3 py-1.5 text-xs bg-surface border border-hairline rounded-md"
              />
              <button
                type="button"
                onClick={addCriterion}
                className="px-3 py-1.5 text-xs font-medium text-ink bg-subtle hover:bg-hairline rounded-md whitespace-nowrap shrink-0"
              >
                Добавить
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-5 pt-8 border-t border-hairline">
        <h2 className="text-base font-semibold text-ink">02. Творческий бриф</h2>
        <div>
          <label htmlFor="brief-scene" className="block text-xs font-medium text-muted mb-1.5">
            Сцена и атмосфера
          </label>
          <textarea
            id="brief-scene"
            rows={2}
            value={brief.scene}
            onChange={(e) => onUpdateBrief({ scene: e.target.value })}
            className="w-full px-3 py-2 text-sm bg-surface border border-hairline rounded-md text-ink leading-relaxed"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label htmlFor="brief-emotion" className="block text-xs font-medium text-muted mb-1.5">
              Эмоциональный центр
            </label>
            <input
              id="brief-emotion"
              type="text"
              value={brief.emotional_center}
              onChange={(e) => onUpdateBrief({ emotional_center: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-surface border border-hairline rounded-md text-ink"
            />
          </div>
          <div>
            <label htmlFor="brief-perspective" className="block text-xs font-medium text-muted mb-1.5">
              Перспектива повествования
            </label>
            <input
              id="brief-perspective"
              type="text"
              value={brief.narrative_perspective}
              onChange={(e) => onUpdateBrief({ narrative_perspective: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-surface border border-hairline rounded-md text-ink"
            />
          </div>
        </div>

        <div className="space-y-3 pt-2">
          <h3 className="text-xs font-medium text-muted">Варианты направления стиля</h3>
          <div className="divide-y divide-hairline border border-hairline bg-surface rounded-md">
            {brief.style_options.length === 0 && (
              <p className="p-4 text-xs text-muted">Добавьте один или несколько вариантов направления.</p>
            )}
            {brief.style_options.map((opt) => {
              const selected = brief.selected_style_ref === opt.id;
              return (
                <div key={opt.id} className="flex items-start justify-between gap-4 p-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-ink">{opt.label}</span>
                      {selected && (
                        <span className="text-xs font-medium text-accent">· Выбрано</span>
                      )}
                    </div>
                    {opt.description && <p className="text-xs text-muted">{opt.description}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!selected && (
                      <button
                        type="button"
                        onClick={() => onUpdateBrief({ selected_style_ref: opt.id })}
                        className="px-3 py-1 text-xs font-medium text-accent hover:bg-accent-soft rounded-md transition-colors whitespace-nowrap"
                      >
                        Выбрать
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={`Удалить направление "${opt.label}"`}
                      onClick={() =>
                        onUpdateBrief({
                          style_options: brief.style_options.filter((o) => o.id !== opt.id),
                          selected_style_ref:
                            brief.selected_style_ref === opt.id ? null : brief.selected_style_ref,
                        })
                      }
                      className="p-1 text-muted hover:text-red-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_auto] gap-2">
            <input
              type="text"
              value={newStyleLabel}
              onChange={(e) => setNewStyleLabel(e.target.value)}
              placeholder="Название варианта"
              className="px-3 py-1.5 text-xs bg-surface border border-hairline rounded-md"
            />
            <input
              type="text"
              value={newStyleDesc}
              onChange={(e) => setNewStyleDesc(e.target.value)}
              placeholder="Краткое описание звучания"
              className="px-3 py-1.5 text-xs bg-surface border border-hairline rounded-md"
            />
            <button
              type="button"
              onClick={addStyleOption}
              className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-medium text-ink bg-subtle hover:bg-hairline rounded-md whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Добавить
            </button>
          </div>
        </div>

        <div className="space-y-2.5 pt-2">
          <h3 className="text-xs font-medium text-muted">Исключения (чего избегать)</h3>
          <ul className="divide-y divide-hairline border-t border-b border-hairline">
            {brief.exclusions.length === 0 && (
              <li className="py-2.5 text-xs text-muted">Список исключений пуст.</li>
            )}
            {brief.exclusions.map((item, idx) => (
              <li key={`${item}-${idx}`} className="flex items-center justify-between gap-2 py-2 text-sm text-ink">
                <span>{item}</span>
                <button
                  type="button"
                  aria-label={`Удалить исключение "${item}"`}
                  onClick={() =>
                    onUpdateBrief({ exclusions: brief.exclusions.filter((_, i) => i !== idx) })
                  }
                  className="p-1 text-muted hover:text-red-700"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex gap-2 max-w-md">
            <input
              type="text"
              value={newExclusion}
              onChange={(e) => setNewExclusion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addExclusion();
                }
              }}
              placeholder="Например: автотюн, театральный пафос"
              className="flex-1 px-3 py-1.5 text-xs bg-surface border border-hairline rounded-md"
            />
            <button
              type="button"
              onClick={addExclusion}
              className="px-3 py-1.5 text-xs font-medium text-ink bg-subtle hover:bg-hairline rounded-md whitespace-nowrap shrink-0"
            >
              Добавить
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
