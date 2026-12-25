import React, { useState } from 'react';
import {
  CharacterPassportPayload,
  VisualPassportPayload,
} from '../core/types';

interface MultimediaSectionProps {
  character?: CharacterPassportPayload;
  visual?: VisualPassportPayload;
  onSaveCharacter: (payload: CharacterPassportPayload, reason: string) => void;
  onSaveVisual: (payload: VisualPassportPayload, reason: string) => void;
}

export function MultimediaSection({
  character,
  visual,
  onSaveCharacter,
  onSaveVisual,
}: MultimediaSectionProps) {
  const [charDraft, setCharDraft] = useState<CharacterPassportPayload>(
    character ?? {
      name: '',
      role_or_archetype: '',
      voice_and_traits: '',
      emotional_core: '',
      constraints: [],
    }
  );
  const [visDraft, setVisDraft] = useState<VisualPassportPayload>(
    visual ?? {
      visual_concept: '',
      palette_notes: '',
      lighting_and_atmosphere: '',
      scene_references: [],
      exclusions: [],
    }
  );

  return (
    <section className="space-y-6 pt-8 border-t border-hairline">
      <div className="space-y-1">
        <h2 className="text-base font-semibold text-ink">
          03. Персонаж и визуальный паспорт (сценарий F)
        </h2>
        <p className="text-xs text-muted">
          Базовые карточки для мультимедийных проектов: удерживают целостность образа, цвета и интонации между песней и визуальным миром.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-surface border border-hairline rounded-md p-5 space-y-4">
          <h3 className="text-sm font-semibold text-ink">Паспорт персонажа</h3>
          <div className="space-y-3">
            <div>
              <label htmlFor="char-name" className="block text-xs font-medium text-muted mb-1">
                Имя / герои
              </label>
              <input
                id="char-name"
                type="text"
                value={charDraft.name}
                onChange={(e) => setCharDraft({ ...charDraft, name: e.target.value })}
                className="w-full px-3 py-1.5 text-sm bg-canvas border border-hairline rounded-md"
              />
            </div>
            <div>
              <label htmlFor="char-role" className="block text-xs font-medium text-muted mb-1">
                Роль или архетип
              </label>
              <input
                id="char-role"
                type="text"
                value={charDraft.role_or_archetype}
                onChange={(e) =>
                  setCharDraft({ ...charDraft, role_or_archetype: e.target.value })
                }
                className="w-full px-3 py-1.5 text-sm bg-canvas border border-hairline rounded-md"
              />
            </div>
            <div>
              <label htmlFor="char-traits" className="block text-xs font-medium text-muted mb-1">
                Черты и интонация
              </label>
              <textarea
                id="char-traits"
                rows={2}
                value={charDraft.voice_and_traits}
                onChange={(e) =>
                  setCharDraft({ ...charDraft, voice_and_traits: e.target.value })
                }
                className="w-full px-3 py-1.5 text-sm bg-canvas border border-hairline rounded-md"
              />
            </div>
            <div>
              <label htmlFor="char-core" className="block text-xs font-medium text-muted mb-1">
                Эмоциональное ядро
              </label>
              <input
                id="char-core"
                type="text"
                value={charDraft.emotional_core}
                onChange={(e) =>
                  setCharDraft({ ...charDraft, emotional_core: e.target.value })
                }
                className="w-full px-3 py-1.5 text-sm bg-canvas border border-hairline rounded-md"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSaveCharacter(charDraft, 'Обновлён паспорт персонажа')}
            className="px-4 py-2 text-xs font-medium text-ink bg-subtle hover:bg-hairline rounded-md transition-colors whitespace-nowrap"
          >
            Сохранить версию персонажа
          </button>
        </div>

        <div className="bg-surface border border-hairline rounded-md p-5 space-y-4">
          <h3 className="text-sm font-semibold text-ink">Визуальный паспорт</h3>
          <div className="space-y-3">
            <div>
              <label htmlFor="vis-concept" className="block text-xs font-medium text-muted mb-1">
                Визуальная концепция
              </label>
              <textarea
                id="vis-concept"
                rows={2}
                value={visDraft.visual_concept}
                onChange={(e) => setVisDraft({ ...visDraft, visual_concept: e.target.value })}
                className="w-full px-3 py-1.5 text-sm bg-canvas border border-hairline rounded-md"
              />
            </div>
            <div>
              <label htmlFor="vis-palette" className="block text-xs font-medium text-muted mb-1">
                Цветовая палитра
              </label>
              <input
                id="vis-palette"
                type="text"
                value={visDraft.palette_notes}
                onChange={(e) => setVisDraft({ ...visDraft, palette_notes: e.target.value })}
                className="w-full px-3 py-1.5 text-sm bg-canvas border border-hairline rounded-md"
              />
            </div>
            <div>
              <label htmlFor="vis-light" className="block text-xs font-medium text-muted mb-1">
                Свет и атмосфера
              </label>
              <input
                id="vis-light"
                type="text"
                value={visDraft.lighting_and_atmosphere}
                onChange={(e) =>
                  setVisDraft({ ...visDraft, lighting_and_atmosphere: e.target.value })
                }
                className="w-full px-3 py-1.5 text-sm bg-canvas border border-hairline rounded-md"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSaveVisual(visDraft, 'Обновлён визуальный паспорт')}
            className="px-4 py-2 text-xs font-medium text-ink bg-subtle hover:bg-hairline rounded-md transition-colors whitespace-nowrap"
          >
            Сохранить визуальную версию
          </button>
        </div>
      </div>
    </section>
  );
}
