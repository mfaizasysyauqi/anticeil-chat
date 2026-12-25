import { useRef, useState, type ElementType } from 'react';
import { Download, FileText, FileUp, X } from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import { Button, buttonVariants } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { formatFileSize } from '@/shared/utils/atlas/format-file-size';

export interface PdfOperationOption {
  id: string;
  label: string;
  icon: ElementType;
}

export function ToolSection({
  title,
  htmlFor,
  hint,
  children,
}: {
  title: string;
  htmlFor?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="text-2xs font-medium text-foreground">
        {title}
      </label>
      {children}
      {hint && <p className="text-2xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function OperationPicker({
  operations,
  value,
  onChange,
}: {
  operations: PdfOperationOption[];
  value: string;
  onChange: (id: string) => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
      {operations.map((operation) => {
        const Icon = operation.icon;
        const isActive = value === operation.id;
        return (
          <button
            key={operation.id}
            type="button"
            onClick={() => onChange(operation.id)}
            aria-pressed={isActive}
            className={cn(
              'flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-2xs font-medium transition-colors',
              'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary',
              isActive
                ? 'border-primary/50 bg-primary/10 text-primary'
                : 'border-border/60 bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground',
            )}
          >
            <Icon className="size-4" />
            <span className="text-center leading-tight">{t(operation.label)}</span>
          </button>
        );
      })}
    </div>
  );
}

export function FileDropzone({
  accept,
  multiple,
  onFiles,
  formatLabel,
}: {
  accept: string;
  multiple: boolean;
  onFiles: (files: FileList | null) => void;
  formatLabel: string;
}) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setIsDragging(false);
        onFiles(event.dataTransfer.files);
      }}
      onClick={() => inputRef.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') inputRef.current?.click();
      }}
      className={cn(
        'flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-8 text-center transition-colors',
        'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary',
        isDragging
          ? 'border-primary bg-primary/5'
          : 'border-border/80 bg-card/50 hover:border-primary/40 hover:bg-card',
      )}
    >
      <span className="flex size-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        <FileUp className="size-5" />
      </span>
      <p className="text-sm font-medium text-foreground">
        {t('Tarik file ke sini atau pilih manual')}
      </p>
      <p className="text-2xs text-muted-foreground">
        {formatLabel}
        {multiple ? ` · ${t('Bisa beberapa file')}` : ''}
      </p>
      <Button
        variant="outline"
        size="sm"
        className="mt-1"
        onClick={(event) => {
          event.stopPropagation();
          inputRef.current?.click();
        }}
      >
        {t('Pilih file')}
      </Button>
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        accept={accept}
        multiple={multiple}
        onChange={(event) => {
          onFiles(event.target.files);
          event.target.value = '';
        }}
      />
    </div>
  );
}

export function SelectedFileList({
  files,
  onRemove,
}: {
  files: File[];
  onRemove: (index: number) => void;
}) {
  const { t } = useTranslation();

  if (files.length === 0) return null;

  return (
    <ul className="space-y-1.5">
      {files.map((file, index) => (
        <li
          key={`${file.name}-${index}`}
          className="flex items-center gap-2.5 rounded-lg border border-border/60 bg-card px-3 py-2 text-xs"
        >
          <FileText className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate text-foreground">{file.name}</span>
          <span className="shrink-0 text-2xs tabular-nums text-muted-foreground">
            {formatFileSize(file.size)}
          </span>
          <Button
            variant="ghost"
            size="icon-sm"
            className="size-6 text-muted-foreground hover:text-destructive-text"
            aria-label={t('Hapus file')}
            onClick={() => onRemove(index)}
          >
            <X className="size-3.5" />
          </Button>
        </li>
      ))}
    </ul>
  );
}

export function ProcessingResult({
  result,
}: {
  result: { url: string; name: string; size: number } | null;
}) {
  const { t } = useTranslation();

  if (!result) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-success-600/30 bg-success-50/40 px-3.5 py-2.5 dark:bg-success-950/30">
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-foreground">{result.name}</p>
        <p className="text-2xs text-muted-foreground">{formatFileSize(result.size)}</p>
      </div>
      <a
        href={result.url}
        download={result.name}
        className={buttonVariants({ variant: 'outline', size: 'sm' })}
      >
        <Download />
        {t('Unduh hasil')}
      </a>
    </div>
  );
}
