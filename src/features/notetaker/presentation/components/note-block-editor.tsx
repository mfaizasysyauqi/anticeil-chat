import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils';
import type {
  NoteBlock,
  NoteBlockType,
} from '@/features/notetaker/domain/entities/meeting-note';

const BLOCK_TYPES: NoteBlockType[] = [
  'paragraph',
  'heading',
  'checklist',
  'code',
  'quote',
  'divider',
];

function isBlockType(value: string): value is NoteBlockType {
  return (BLOCK_TYPES as string[]).includes(value);
}

function newBlockId(): string {
  return `blk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function newBlock(type: NoteBlockType = 'paragraph'): NoteBlock {
  return { id: newBlockId(), type, text: '' };
}

function normalizeBlocks(blocks: NoteBlock[]): NoteBlock[] {
  return blocks.map((block) => ({ ...block, id: block.id || newBlockId() }));
}

function typeLabel(type: NoteBlockType, t: (key: string) => string): string {
  switch (type) {
    case 'heading':
      return t('Judul');
    case 'checklist':
      return t('Checklist');
    case 'code':
      return t('Kode');
    case 'quote':
      return t('Kutipan');
    case 'divider':
      return t('Pemisah');
    default:
      return t('Paragraf');
  }
}

interface NoteBlockEditorProps {
  blocks: NoteBlock[];
  onChange: (blocks: NoteBlock[]) => void;
}

export function NoteBlockEditor({ blocks: incoming, onChange }: NoteBlockEditorProps) {
  const { t } = useTranslation();
  const [blocks, setBlocks] = useState<NoteBlock[]>(() => normalizeBlocks(incoming));

  useEffect(() => {
    setBlocks(normalizeBlocks(incoming));
  }, [incoming]);

  const commit = (next: NoteBlock[]) => {
    setBlocks(next);
    onChange(next);
  };

  const update = (id: string, patch: Partial<NoteBlock>) => {
    commit(blocks.map((block) => (block.id === id ? { ...block, ...patch } : block)));
  };

  const addAfter = (index: number) => {
    const next = [...blocks];
    next.splice(index + 1, 0, newBlock());
    commit(next);
  };

  const remove = (id: string) => {
    commit(blocks.filter((block) => block.id !== id));
  };

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= blocks.length) return;
    const next = [...blocks];
    [next[index], next[target]] = [next[target], next[index]];
    commit(next);
  };

  const changeType = (id: string, type: NoteBlockType) => {
    update(id, { type, checked: type === 'checklist' ? false : undefined });
  };

  return (
    <div className="space-y-1">
      {blocks.map((block, index) => (
        <div
          key={block.id}
          className="group relative flex items-start gap-1 rounded-lg px-1 py-0.5 transition-colors hover:bg-muted/20"
        >
          <div className="flex flex-col items-center pt-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
            <button
              type="button"
              onClick={() => addAfter(index)}
              title={t('Tambah blok')}
              className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
            >
              <Plus className="size-3" />
            </button>
          </div>

          <div className="min-w-0 flex-1">
            {block.type === 'divider' ? (
              <hr className="my-3 border-border" />
            ) : block.type === 'checklist' ? (
              <label className="flex items-start gap-2">
                <input
                  type="checkbox"
                  checked={block.checked === true}
                  onChange={(event) => update(block.id, { checked: event.target.checked })}
                  className="mt-1.5 accent-primary"
                />
                <AutoTextarea
                  value={block.text}
                  onChange={(text) => update(block.id, { text })}
                  className={cn(
                    'text-sm',
                    block.checked && 'text-muted-foreground line-through',
                  )}
                  placeholder={t('Item daftar')}
                />
              </label>
            ) : (
              <AutoTextarea
                value={block.text}
                onChange={(text) => update(block.id, { text })}
                className={cn(
                  block.type === 'heading' && 'text-base font-bold',
                  block.type === 'code' && 'font-mono text-xs',
                  block.type === 'quote' &&
                    'border-l-2 border-border pl-3 text-sm text-muted-foreground italic',
                  block.type === 'paragraph' && 'text-sm',
                )}
                placeholder={t('Tulis sesuatu...')}
              />
            )}
          </div>

          <div className="flex flex-col items-end gap-0.5 pt-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
            <select
              value={block.type}
              onChange={(event) => {
                if (isBlockType(event.target.value)) changeType(block.id, event.target.value);
              }}
              className="h-6 rounded border border-border/60 bg-card px-1 text-2xs text-muted-foreground cursor-pointer"
              aria-label={t('Tipe blok')}
            >
              {BLOCK_TYPES.map((type) => (
                <option key={type} value={type}>
                  {typeLabel(type, t)}
                </option>
              ))}
            </select>

            <div className="flex items-center">
              <button
                type="button"
                onClick={() => move(index, -1)}
                disabled={index === 0}
                title={t('Naik')}
                className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30 cursor-pointer"
              >
                <ChevronUp className="size-3" />
              </button>
              <button
                type="button"
                onClick={() => move(index, 1)}
                disabled={index === blocks.length - 1}
                title={t('Turun')}
                className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30 cursor-pointer"
              >
                <ChevronDown className="size-3" />
              </button>
              <button
                type="button"
                onClick={() => remove(block.id)}
                title={t('Hapus blok')}
                className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-destructive-text cursor-pointer"
              >
                <Trash2 className="size-3" />
              </button>
            </div>
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={() => commit([...blocks, newBlock()])}
        className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-2xs font-semibold text-muted-foreground transition-colors hover:bg-muted/30 hover:text-foreground cursor-pointer"
      >
        <Plus className="size-3.5" />
        {t('Tambah blok')}
      </button>
    </div>
  );
}

interface AutoTextareaProps {
  value: string;
  onChange: (value: string) => void;
  className?: string;
  placeholder?: string;
}

function AutoTextarea({ value, onChange, className, placeholder }: AutoTextareaProps) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${element.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      value={value}
      placeholder={placeholder}
      rows={1}
      onChange={(event) => onChange(event.target.value)}
      className={cn(
        'w-full resize-none border-0 bg-transparent p-1 text-foreground outline-none placeholder:text-muted-foreground/60',
        className,
      )}
    />
  );
}
