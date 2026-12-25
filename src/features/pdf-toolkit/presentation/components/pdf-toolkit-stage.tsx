import { useEffect, useRef, useState, type ElementType } from 'react';
import { Files, Hash, Images, Merge, Minimize2, Play, RotateCw, Scissors, Stamp, Trash2, ArrowUpDown } from 'lucide-react';
import { LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import { useTranslation } from '@/core/i18n';
import { cn } from '@/shared/utils/index';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { ScrollArea } from '@/shared/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import {
  FileDropzone,
  OperationPicker,
  ProcessingResult,
  SelectedFileList,
  ToolSection,
} from '@/features/pdf-toolkit/presentation/components/pdf-toolkit-parts';
import {
  addPageNumbers,
  addWatermark,
  extractPages,
  imagesToPdf,
  mergePdfs,
  optimizePdf,
  removePages,
  reorderPages,
  rotatePdf,
  splitPdf,
} from '@/features/pdf-toolkit/data/services/pdf-toolkit-service';

type PdfOperation =
  | 'merge'
  | 'extract'
  | 'split'
  | 'rotate'
  | 'remove'
  | 'images'
  | 'organize'
  | 'page_numbers'
  | 'watermark'
  | 'optimize';

interface OperationConfig {
  id: PdfOperation;
  label: string;
  icon: ElementType;
  multiple: boolean;
  accept: string;
  needsRange: boolean;
  needsRotation: boolean;
  needsOrder?: boolean;
  needsWatermark?: boolean;
  needsStartNumber?: boolean;
}

const OPERATIONS: OperationConfig[] = [
  { id: 'merge', label: 'Gabung PDF', icon: Merge, multiple: true, accept: 'application/pdf', needsRange: false, needsRotation: false },
  { id: 'extract', label: 'Ambil Halaman', icon: Scissors, multiple: false, accept: 'application/pdf', needsRange: true, needsRotation: false },
  { id: 'split', label: 'Pecah per Halaman', icon: Files, multiple: false, accept: 'application/pdf', needsRange: false, needsRotation: false },
  { id: 'rotate', label: 'Rotasi Halaman', icon: RotateCw, multiple: false, accept: 'application/pdf', needsRange: true, needsRotation: true },
  { id: 'remove', label: 'Hapus Halaman', icon: Trash2, multiple: false, accept: 'application/pdf', needsRange: true, needsRotation: false },
  { id: 'organize', label: 'Urutkan Halaman', icon: ArrowUpDown, multiple: false, accept: 'application/pdf', needsRange: false, needsRotation: false, needsOrder: true },
  { id: 'page_numbers', label: 'Nomor Halaman', icon: Hash, multiple: false, accept: 'application/pdf', needsRange: false, needsRotation: false, needsStartNumber: true },
  { id: 'watermark', label: 'Watermark', icon: Stamp, multiple: false, accept: 'application/pdf', needsRange: false, needsRotation: false, needsWatermark: true },
  { id: 'optimize', label: 'Optimalkan', icon: Minimize2, multiple: false, accept: 'application/pdf', needsRange: false, needsRotation: false },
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
  order,
  watermarkText,
  startNumber,
}: {
  operation: PdfOperation;
  files: File[];
  range: string;
  rotation: number;
  order: string;
  watermarkText: string;
  startNumber: number;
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
  if (operation === 'organize') {
    return { blob: await reorderPages({ file: first, order }), name: `${baseName(first)}-urut.pdf` };
  }
  if (operation === 'page_numbers') {
    return {
      blob: await addPageNumbers({ file: first, start: startNumber, position: 'bottom' }),
      name: `${baseName(first)}-nomor.pdf`,
    };
  }
  if (operation === 'watermark') {
    return {
      blob: await addWatermark({ file: first, text: watermarkText, opacity: 0.25 }),
      name: `${baseName(first)}-watermark.pdf`,
    };
  }
  if (operation === 'optimize') {
    return { blob: await optimizePdf({ file: first }), name: `${baseName(first)}-optim.pdf` };
  }
  return { blob: await removePages({ file: first, range }), name: `${baseName(first)}-hasil.pdf` };
}

export function PdfToolkitStage() {
  const { t } = useTranslation();
  const [operation, setOperation] = useState<PdfOperation>('merge');
  const [files, setFiles] = useState<File[]>([]);
  const [range, setRange] = useState('1-3');
  const [rotation, setRotation] = useState(90);
  const [pageOrder, setPageOrder] = useState('');
  const [watermarkText, setWatermarkText] = useState('ANTICEIL');
  const [startNumber, setStartNumber] = useState('1');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ url: string; name: string; size: number } | null>(null);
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
    setPageOrder('');
    setWatermarkText('ANTICEIL');
    setStartNumber('1');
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
      const { blob, name } = await runOperation({
        operation,
        files,
        range,
        rotation,
        order: pageOrder,
        watermarkText,
        startNumber: Number(startNumber) || 1,
      });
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
      <ScrollArea className="min-h-0 flex-1">
        <div
          className={cn(
            'mx-auto w-full max-w-3xl space-y-4',
            LAYOUT_PAGE_SPACING.BODY_HORIZONTAL,
            LAYOUT_PAGE_SPACING.VERTICAL,
          )}
        >
          <OperationPicker
            operations={OPERATIONS.map(({ id, label, icon }) => ({ id, label, icon }))}
            value={operation}
            onChange={(id) => setOperation(id as PdfOperation)}
          />

          <FileDropzone
            accept={config.accept}
            multiple={config.multiple}
            onFiles={handleFiles}
            formatLabel={operation === 'images' ? t('Format: PNG atau JPG') : t('Format: PDF')}
          />

          <SelectedFileList
            files={files}
            onRemove={(index) => setFiles((prev) => prev.filter((_, itemIndex) => itemIndex !== index))}
          />

          {(config.needsRange ||
            config.needsRotation ||
            config.needsOrder ||
            config.needsWatermark ||
            config.needsStartNumber) && (
            <div className="grid gap-3 sm:grid-cols-2">
              {config.needsRange && (
                <ToolSection
                  title={t('Rentang halaman')}
                  hint={t('Contoh: 1-3,5. Kosongkan untuk semua halaman.')}
                >
                  <Input
                    value={range}
                    onChange={(event) => setRange(event.target.value)}
                    placeholder="1-3,5"
                  />
                </ToolSection>
              )}
              {config.needsRotation && (
                <ToolSection title={t('Rotasi')}>
                  <Select
                    value={String(rotation)}
                    onValueChange={(value) => setRotation(Number(value))}
                  >
                    <SelectTrigger size="sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="90">90°</SelectItem>
                      <SelectItem value="180">180°</SelectItem>
                      <SelectItem value="270">270°</SelectItem>
                    </SelectContent>
                  </Select>
                </ToolSection>
              )}
              {config.needsOrder && (
                <ToolSection
                  title={t('Urutan halaman baru')}
                  hint={t('Contoh: 3,1,2,5-7. Boleh mengulang halaman. Kosongkan untuk urutan asli.')}
                >
                  <Input
                    value={pageOrder}
                    onChange={(event) => setPageOrder(event.target.value)}
                    placeholder="3,1,2,5-7"
                  />
                </ToolSection>
              )}
              {config.needsWatermark && (
                <ToolSection title={t('Teks watermark')} hint={t('Ditulis diagonal di tengah halaman.')}>
                  <Input
                    value={watermarkText}
                    onChange={(event) => setWatermarkText(event.target.value)}
                    placeholder="ANTICEIL"
                  />
                </ToolSection>
              )}
              {config.needsStartNumber && (
                <ToolSection title={t('Mulai nomor dari')}>
                  <Input
                    type="number"
                    min={1}
                    value={startNumber}
                    onChange={(event) => setStartNumber(event.target.value)}
                  />
                </ToolSection>
              )}
            </div>
          )}

          {error && <p className="text-xs text-destructive-text">{error}</p>}

          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              onClick={() => void handleProcess()}
              loading={isProcessing}
              disabled={files.length === 0 || isProcessing}
            >
              {!isProcessing && <Play />}
              {t('Proses')}
            </Button>
          </div>

          <ProcessingResult result={result} />
        </div>
      </ScrollArea>
    </div>
  );
}
