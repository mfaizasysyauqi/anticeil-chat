import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { Flag } from 'lucide-react';
import { SmallDialog } from '@/shared/ui/small-dialog';
import { MediumDialog } from '@/shared/ui/medium-dialog';
import { Input } from '@/shared/ui/input';
import { Switch } from '@/shared/ui/switch';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';
import type { FamilyConnection } from '@/features/user-settings/data/datasources/security-api';

export interface FamilySafetyDialogsProps {
  confirmDisconnectTarget: FamilyConnection | null;
  setConfirmDisconnectTarget: Dispatch<SetStateAction<FamilyConnection | null>>;
  handleConfirmDisconnect: () => void;
  showReportModal: boolean;
  setShowReportModal: (open: boolean) => void;
  handleSubmitSafetyReport: (e: FormEvent) => void;
  isSubmittingReport: boolean;
  reportCategory: string;
  setReportCategory: (value: string) => void;
  reportTarget: string;
  setReportTarget: (value: string) => void;
  reportReason: string;
  setReportReason: (value: string) => void;
  reportShareWithGuardian: boolean;
  setReportShareWithGuardian: (value: boolean) => void;
}

export function FamilySafetyDialogs({
  confirmDisconnectTarget,
  setConfirmDisconnectTarget,
  handleConfirmDisconnect,
  showReportModal,
  setShowReportModal,
  handleSubmitSafetyReport,
  isSubmittingReport,
  reportCategory,
  setReportCategory,
  reportTarget,
  setReportTarget,
  reportReason,
  setReportReason,
  reportShareWithGuardian,
  setReportShareWithGuardian,
}: FamilySafetyDialogsProps) {
  const { t } = useTranslation();
  return (
    <>
      <SmallDialog
        open={Boolean(confirmDisconnectTarget)}
        onOpenChange={(open) => !open && setConfirmDisconnectTarget(null)}
        variant="destructive"
        title={t('Putuskan Koneksi Keluarga')}
        description={t(
          'Apakah Anda yakin ingin memutuskan koneksi Family Center dengan {{name}}? Semua kontrol waktu layar, batas belanja, dan ringkasan aktivitas akan dihentikan.',
          { name: confirmDisconnectTarget?.name || '' },
        )}
        confirmLabel={t('Putuskan')}
        onConfirm={handleConfirmDisconnect}
      />

      <MediumDialog
        open={showReportModal}
        onOpenChange={setShowReportModal}
        icon={<Flag className="w-4 h-4 text-destructive-text shrink-0" />}
        title={t('Buat Laporan Keamanan')}
        description={t('Laporkan perilaku tidak aman dan bagikan ringkasannya kepada Wali di Family Center.')}
        onSubmit={handleSubmitSafetyReport}
        isLoading={isSubmittingReport}
        confirmLabel={t('Kirim Laporan')}
      >
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">{t('Kategori')}</label>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'harassment', label: t('Pelecehan / Perundungan') },
                { id: 'inappropriate_content', label: t('Konten Tidak Pantas') },
                { id: 'scam', label: t('Penipuan / Phishing') },
                { id: 'spam', label: t('Spam') },
                { id: 'other', label: t('Lainnya') },
              ].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setReportCategory(c.id)}
                  className={cn(
                    'px-2.5 py-1 rounded-md text-2xs font-semibold border cursor-pointer',
                    reportCategory === c.id
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-muted/30 border-border text-muted-foreground',
                  )}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">{t('Akun atau Colony Terkait')}</label>
            <Input
              value={reportTarget}
              onChange={(e) => setReportTarget(e.target.value)}
              placeholder={t('mis. @pengguna atau Nama Colony')}
              className="h-9 text-xs bg-muted/40"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">{t('Keterangan Singkat')}</label>
            <textarea
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder={t('Jelaskan secara singkat apa yang terjadi...')}
              rows={3}
              className="w-full rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary resize-none"
              required
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-xs font-medium text-foreground">
              {t('Bagikan ringkasan laporan ke Wali Family Center')}
            </span>
            <Switch checked={reportShareWithGuardian} onCheckedChange={setReportShareWithGuardian} />
          </div>
        </div>
      </MediumDialog>
    </>
  );
}
