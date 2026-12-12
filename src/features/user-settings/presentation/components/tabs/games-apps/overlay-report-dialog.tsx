import { useState, type FormEvent } from 'react';
import { Bug, Loader2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Switch } from '@/shared/ui/switch';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import type { OverlaySettings } from '@/shared/api/user-settings/user-settings-api';
import { overlayApi } from '@/shared/api/overlay/overlay-api';
import type { OverlayReportItem } from '@/shared/contracts/overlay/overlay';;

const REPORT_CATEGORIES = [
  { value: 'visibility', label: 'Overlay tidak muncul atau tertutup game' },
  { value: 'keybind', label: 'Shortcut keyboard tidak merespons' },
  { value: 'voice_widget', label: 'Widget Suara / audio tidak sinkron' },
  { value: 'performance', label: 'Lag / FPS drop atau grafis berkedip' },
  { value: 'other', label: 'Masalah lainnya' },
];

interface OverlayReportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  overlay: OverlaySettings;
  isDesktop: boolean;
  onReportSubmitted: (report: OverlayReportItem) => void;
}

export function OverlayReportDialog({
  open,
  onOpenChange,
  overlay,
  isDesktop,
  onReportSubmitted,
}: OverlayReportDialogProps) {
  const { t } = useTranslation();
  const [reportCategory, setReportCategory] = useState('visibility');
  const [reportTitle, setReportTitle] = useState('');
  const [reportDesc, setReportDesc] = useState('');
  const [includeDiagnostics, setIncludeDiagnostics] = useState(true);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  const handleSubmitReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!reportDesc.trim()) {
      toast.error(t('Jelaskan masalah overlay yang Anda alami terlebih dahulu.'));
      return;
    }
    setIsSubmittingReport(true);
    try {
      const diagnostics = includeDiagnostics
        ? {
            runtime: isDesktop ? 'tauri-desktop' : 'web',
            userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
            enableOverlay: overlay.enableOverlay,
            enableLegacyOverlay: overlay.enableLegacyOverlay,
            overlayLockKeybind: overlay.overlayLockKeybind,
            enableClickableRegions: overlay.enableClickableRegions,
            viewport:
              typeof window !== 'undefined'
                ? `${window.innerWidth}x${window.innerHeight}`
                : 'unknown',
          }
        : {};

      const res = await overlayApi.submitReport({
        category: reportCategory,
        title:
          reportTitle.trim() ||
          t(REPORT_CATEGORIES.find((c) => c.value === reportCategory)?.label || 'Masalah Overlay'),
        description: reportDesc.trim(),
        diagnostics,
      });

      if (res?.report) {
        onReportSubmitted(res.report);
        toast.success(
          t('Laporan terkirim (#{{id}}). Tim kami akan meninjaunya!', { id: res.report.id }),
        );
      } else {
        toast.success(t('Terima kasih! Laporan masalah overlay telah dikirim ke tim pengembang.'));
      }
      setReportTitle('');
      setReportDesc('');
      onOpenChange(false);
    } catch {
      toast.error(t('Gagal mengirim laporan masalah overlay. Coba lagi sebentar.'));
    } finally {
      setIsSubmittingReport(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md z-[80]" overlayClassName="z-[79]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Bug className="w-4 h-4 text-primary" />
            <span>{t('Report a Problem')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            {t('Laporkan kendala Overlay Aplikasi agar tercatat langsung ke tiket tim pengembang.')}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmitReport} className="space-y-3.5">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">
              {t('Kategori Masalah')}
            </label>
            <Select value={reportCategory} onValueChange={setReportCategory}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="z-[90]">
                {REPORT_CATEGORIES.map((c) => (
                  <SelectItem key={c.value} value={c.value} className="text-xs">
                    {t(c.label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">
              {t('Judul Singkat')}
            </label>
            <Input
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              placeholder={t('Contoh: Overlay chat tidak terbuka saat tekan shortcut')}
              className="h-9 text-xs"
              maxLength={140}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">
              {t('Detail Masalah')}
            </label>
            <textarea
              rows={3}
              value={reportDesc}
              onChange={(e) => setReportDesc(e.target.value)}
              placeholder={t('Ceritakan langkah yang terjadi, nama game/aplikasi, dan gejala yang muncul...')}
              className="w-full rounded-lg border border-border bg-background p-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:border-primary resize-none"
              required
            />
          </div>

          <label className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-muted/40 border border-border/60 text-xs cursor-pointer">
            <span className="text-muted-foreground">
              {t('Sertakan log konfigurasi Overlay & perangkat untuk membantu investigasi')}
            </span>
            <Switch
              checked={includeDiagnostics}
              onCheckedChange={setIncludeDiagnostics}
            />
          </label>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="text-xs cursor-pointer"
            >
              {t('Batal')}
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSubmittingReport || !reportDesc.trim()}
              className="text-xs font-semibold gap-1.5 cursor-pointer"
            >
              {isSubmittingReport && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{t('Kirim Laporan')}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
