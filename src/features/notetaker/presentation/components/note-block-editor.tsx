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
    <div className="flex flex-col">
      {blocks.map((block, index) => (
        <div
          key={block.id}
          className="group flex flex-wrap items-start gap-1 rounded-md px-1 py-0.5 transition-colors hover:bg-muted/25 focus-within:bg-muted/25"
        >
          <div className="flex w-6 shrink-0 justify-center pt-1">
            <button
              type="button"
              onClick={() => addAfter(index)}
              title={t('Tambah blok')}
              className="cursor-pointer rounded p-0.5 text-muted-foreground/50 opacity-100 transition-opacity hover:bg-muted hover:text-foreground sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
            >
              <Plus className="size-3.5" />
            </button>
          </div>

          <div className="min-w-0 flex-1">
            {block.type === 'divider' ? (
              <hr className="my-2.5 border-border/60" />
            ) : block.type === 'checklist' ? (
              <label className="flex items-start gap-2 py-0.5">
                <input
                  type="checkbox"
                  checked={block.checked === true}
                  onChange={(event) => update(block.id, { checked: event.target.checked })}
                  className="mt-1.5 size-3.5 accent-primary"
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
                  block.type === 'heading' && 'text-sm font-semibold',
                  block.type === 'code' &&
                    'rounded bg-muted/40 px-2 font-mono text-xs leading-relaxed',
                  block.type === 'quote' &&
                    'border-l-2 border-border pl-3 text-sm text-muted-foreground',
                  block.type === 'paragraph' && 'text-sm',
                )}
                placeholder={t('Tulis sesuatu...')}
              />
            )}
          </div>

          <div className="flex w-full shrink-0 items-center justify-end gap-0.5 pl-7 pt-0.5 opacity-100 transition-opacity sm:w-[104px] sm:pl-0 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
            <select
              value={block.type}
              onChange={(event) => {
                if (isBlockType(event.target.value)) changeType(block.id, event.target.value);
              }}
              className="h-6 cursor-pointer rounded-md border border-border/60 bg-transparent px-1 text-2xs text-muted-foreground outline-none"
              aria-label={t('Tipe blok')}
            >
              {BLOCK_TYPES.map((type) => (
                <option key={type} value={type}>
                  {typeLabel(type, t)}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => move(index, -1)}
              disabled={index === 0}
              title={t('Naik')}
              className="cursor-pointer rounded p-0.5 text-muted-foreground/70 transition-colors hover:bg-muted hover:text-foreground disabled:cursor-default disabled:opacity-25"
            >
              <ChevronUp className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => move(index, 1)}
              disabled={index === blocks.length - 1}
              title={t('Turun')}
              className="cursor-pointer rounded p-0.5 text-muted-foreground/70 transition-colors hover:bg-muted hover:text-foreground disabled:cursor-default disabled:opacity-25"
            >
              <ChevronDown className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => remove(block.id)}
              title={t('Hapus blok')}
              className="cursor-pointer rounded p-0.5 text-muted-foreground/70 transition-colors hover:bg-muted hover:text-destructive-text"
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={() => commit([...blocks, newBlock()])}
        className="mt-0.5 flex items-center gap-1.5 rounded-md px-1 py-1.5 text-2xs font-medium text-muted-foreground transition-colors hover:bg-muted/30 hover:text-foreground cursor-pointer"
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
        'w-full resize-none border-0 bg-transparent px-1 py-0.5 text-foreground outline-none placeholder:text-muted-foreground/50',
        className,
      )}
    />
  );
}
