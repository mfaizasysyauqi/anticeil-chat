import { useEffect, useRef, useState, type ElementType } from 'react';
import {
  Download,
  FileText,
  FileUp,
  Files,
  Images,
  Merge,
  Play,
  RotateCw,
  Scissors,
  Trash2,
} from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import { Button, buttonVariants } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { ScrollArea } from '@/shared/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { formatFileSize } from '@/shared/utils/atlas/format-file-size';
import {
  extractPages,
  imagesToPdf,
  mergePdfs,
  removePages,
  rotatePdf,
  splitPdf,
} from '@/features/pdf-toolkit/data/services/pdf-toolkit-service';

type PdfOperation = 'merge' | 'extract' | 'split' | 'rotate' | 'remove' | 'images';

interface OperationConfig {
  id: PdfOperation;
  label: string;
  icon: ElementType;
  multiple: boolean;
  accept: string;
  needsRange: boolean;
  needsRotation: boolean;
}

const OPERATIONS: OperationConfig[] = [
  { id: 'merge', label: 'Gabung PDF', icon: Merge, multiple: true, accept: 'application/pdf', needsRange: false, needsRotation: false },
  { id: 'extract', label: 'Ambil Halaman', icon: Scissors, multiple: false, accept: 'application/pdf', needsRange: true, needsRotation: false },
  { id: 'split', label: 'Pecah per Halaman', icon: Files, multiple: false, accept: 'application/pdf', needsRange: false, needsRotation: false },
  { id: 'rotate', label: 'Rotasi Halaman', icon: RotateCw, multiple: false, accept: 'application/pdf', needsRange: true, needsRotation: true },
  { id: 'remove', label: 'Hapus Halaman', icon: Trash2, multiple: false, accept: 'application/pdf', needsRange: true, needsRotation: false },
  { id: 'images', label: 'Gambar ke PDF', icon: Images, multiple: true, accept: 'image/png,image/jpeg', needsRange: false, needsRotation: false },
];

function baseName(file: File): string {
  return file.name.replace(/\.(pdf|png|jpe?g)$/i, '') || 'dokumen';
}

async function runOperation({
  operation,
  files,
  range,
  rotation,
}: {
  operation: PdfOperation;
  files: File[];
  range: string;
  rotation: number;
}): Promise<{ blob: Blob; name: string }> {
  const first = files[0];
  if (operation === 'merge') {
    return { blob: await mergePdfs({ files }), name: 'gabungan.pdf' };
  }
  if (operation === 'images') {
    return { blob: await imagesToPdf({ files }), name: 'gambar.pdf' };
  }
  if (operation === 'extract') {
    return { blob: await extractPages({ file: first, range }), name: `${baseName(first)}-ekstrak.pdf` };
  }
  if (operation === 'split') {
    return { blob: await splitPdf({ file: first }), name: `${baseName(first)}-halaman.zip` };
  }
  if (operation === 'rotate') {
    return { blob: await rotatePdf({ file: first, rotation, range }), name: `${baseName(first)}-rotasi.pdf` };
  }
  return { blob: await removePages({ file: first, range }), name: `${baseName(first)}-hasil.pdf` };
}

export function PdfToolkitStage() {
  const { t } = useTranslation();
  const [operation, setOperation] = useState<PdfOperation>('merge');
  const [files, setFiles] = useState<File[]>([]);
  const [range, setRange] = useState('1-3');
  const [rotation, setRotation] = useState(90);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ url: string; name: string; size: number } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const resultUrlRef = useRef<string | null>(null);

  const config = OPERATIONS.find((item) => item.id === operation) ?? OPERATIONS[0];

  const clearResult = () => {
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = null;
    }
    setResult(null);
  };

  useEffect(() => {
    setFiles([]);
    setRange('1-3');
    setRotation(90);
    setError('');
    clearResult();
  }, [operation]);

  useEffect(
    () => () => {
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    },
    [],
  );

  const handleFiles = (selected: FileList | null) => {
    if (!selected || selected.length === 0) return;
    const next = Array.from(selected);
    setFiles(config.multiple ? next : next.slice(0, 1));
    setError('');
    clearResult();
  };

  const handleProcess = async () => {
    if (files.length === 0) {
      setError(t('Pilih file terlebih dahulu.'));
      return;
    }
    setIsProcessing(true);
    setError('');
    clearResult();
    try {
      const { blob, name } = await runOperation({ operation, files, range, rotation });
      const url = URL.createObjectURL(blob);
      resultUrlRef.current = url;
      setResult({ url, name, size: blob.size });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Gagal memproses file.'));
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <div className="flex items-center gap-2.5 border-b px-4 py-3 md:px-6">
        <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <FileText className="size-4.5" />
        </div>
        <div>
          <h2 className="text-sm font-semibold leading-tight">{t('PDF Toolkit')}</h2>
          <p className="text-[11px] leading-tight text-muted-foreground">
            {t('Gabung, pecah, rotasi, dan konversi dokumen langsung di perangkat.')}
          </p>
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="mx-auto w-full max-w-3xl space-y-4 p-4 md:p-6">
          <div className="flex flex-wrap gap-1.5">
            {OPERATIONS.map((item) => {
              const Icon = item.icon;
              return (
                <Button
                  key={item.id}
                  variant={operation === item.id ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setOperation(item.id)}
                >
                  <Icon />
                  {t(item.label)}
                </Button>
              );
            })}
          </div>

          <div
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              handleFiles(event.dataTransfer.files);
            }}
            className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border/80 bg-muted/20 px-6 py-8 text-center"
          >
            <FileUp className="size-8 text-muted-foreground/60" />
            <p className="text-sm font-medium">{t('Tarik file ke sini atau pilih manual')}</p>
            <p className="text-xs text-muted-foreground">
              {operation === 'images' ? t('Format: PNG atau JPG') : t('Format: PDF')}
              {config.multiple ? ` · ${t('Bisa beberapa file')}` : ''}
            </p>
            <Button variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
              {t('Pilih file')}
            </Button>
            <input
              ref={inputRef}
              type="file"
              className="hidden"
              accept={config.accept}
              multiple={config.multiple}
              onChange={(event) => {
                handleFiles(event.target.files);
                event.target.value = '';
              }}
            />
          </div>

          {files.length > 0 && (
            <div className="space-y-1.5">
              {files.map((file, index) => (
                <div
                  key={`${file.name}-${index}`}
                  className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs"
                >
                  <span className="truncate text-foreground">{file.name}</span>
                  <span className="shrink-0 text-muted-foreground">{formatFileSize(file.size)}</span>
                </div>
              ))}
            </div>
          )}

          {(config.needsRange || config.needsRotation) && (
            <div className="grid gap-3 sm:grid-cols-2">
              {config.needsRange && (
                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-foreground">{t('Rentang halaman')}</span>
                  <Input
                    value={range}
                    onChange={(event) => setRange(event.target.value)}
                    placeholder="1-3,5"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    {t('Contoh: 1-3,5. Kosongkan untuk semua halaman.')}
                  </p>
                </div>
              )}
              {config.needsRotation && (
                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-foreground">{t('Rotasi')}</span>
                  <Select value={String(rotation)} onValueChange={(value) => setRotation(Number(value))}>
                    <SelectTrigger size="sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="90">90°</SelectItem>
                      <SelectItem value="180">180°</SelectItem>
                      <SelectItem value="270">270°</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          )}

          {error && <p className="text-xs text-destructive-text">{error}</p>}

          <div className="flex flex-wrap items-center gap-2">
            <Button
              onClick={() => void handleProcess()}
              loading={isProcessing}
              disabled={files.length === 0 || isProcessing}
            >
              {!isProcessing && <Play />}
              {t('Proses')}
            </Button>
            {result && (
              <a href={result.url} download={result.name} className={buttonVariants({ variant: 'outline' })}>
                <Download />
                {t('Unduh hasil')} · {formatFileSize(result.size)}
              </a>
            )}
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
