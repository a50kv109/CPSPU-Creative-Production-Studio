import React, { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import {
  exportProjectJson,
  exportProjectMarkdown,
  exportProjectPromptPackText,
} from '../core/export';
import { CPSPUProjectBundle } from '../core/types';
import { Modal } from './ui/Modal';

interface ExportModalProps {
  open: boolean;
  project: CPSPUProjectBundle;
  onClose: () => void;
  onExported: (format: 'json' | 'markdown' | 'prompt_pack') => void;
}

type ExportTab = 'prompt_pack' | 'markdown' | 'json';

function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function ExportModal({ open, project, onClose, onExported }: ExportModalProps) {
  const [tab, setTab] = useState<ExportTab>('prompt_pack');
  const [copied, setCopied] = useState(false);

  const content = useMemo(() => {
    if (tab === 'json') return exportProjectJson(project);
    if (tab === 'markdown') return exportProjectMarkdown(project);
    return exportProjectPromptPackText(project);
  }, [tab, project]);

  const slug = project.passport.id.replace(/[^a-z0-9_-]/gi, '_');
  const fileMeta = {
    json: { name: `${slug}.cpspu.json`, mime: 'application/json;charset=utf-8' },
    markdown: { name: `${slug}.dossier.md`, mime: 'text/markdown;charset=utf-8' },
    prompt_pack: { name: `${slug}.prompt-pack.txt`, mime: 'text/plain;charset=utf-8' },
  }[tab];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    downloadText(fileMeta.name, content, fileMeta.mime);
    onExported(tab);
  };

  return (
    <Modal open={open} title="Экспорт проекта и пакета промптов" onClose={onClose} maxWidthClass="max-w-3xl">
      <div className="space-y-4">
        <div className="flex items-center gap-1 p-1 bg-subtle rounded-lg w-fit">
          {(
            [
              ['prompt_pack', 'Prompt Pack (внешн.)'],
              ['markdown', 'Markdown-досье'],
              ['json', 'Полный JSON'],
            ] as Array<[ExportTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === id ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'prompt_pack' && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
            Честный статус: прямая интеграция с Suno в v0.1 не реализована. Здесь формируется готовый текстовый пакет для копирования во внешний генератор — аудиофайл ещё не создан.
          </p>
        )}

        <pre className="w-full max-h-[420px] overflow-auto p-4 bg-canvas border border-hairline rounded-md font-mono text-xs leading-relaxed text-ink whitespace-pre-wrap">
          {content}
        </pre>

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-hairline">
          <span className="font-mono text-xs text-muted truncate">{fileMeta.name}</span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-ink bg-subtle hover:bg-hairline rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Скопировано' : 'Копировать'}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-accent hover:bg-accent-hover rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Скачать файл
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
