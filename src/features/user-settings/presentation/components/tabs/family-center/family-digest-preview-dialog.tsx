import { Mail } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { MediumDialog } from '@/shared/ui/medium-dialog';
import { formatUsername } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { FamilyWeeklyDigestResponse } from '@/features/user-settings/data/datasources/security-api';

interface FamilyDigestPreviewDialogProps {
  digestPreview: FamilyWeeklyDigestResponse | null;
  setDigestPreview: (digest: FamilyWeeklyDigestResponse | null) => void;
}

export function FamilyDigestPreviewDialog({ digestPreview, setDigestPreview }: FamilyDigestPreviewDialogProps) {
  const { t, locale } = useTranslation();
  return (
      <MediumDialog
        open={Boolean(digestPreview)}
        onOpenChange={(open) => !open && setDigestPreview(null)}
        icon={<Mail className="w-4 h-4 text-primary shrink-0" />}
        title={digestPreview?.subject || t('Ringkasan Mingguan Family Center')}
        description={
          digestPreview?.emailDispatched
            ? t('Ringkasan berhasil dikirim ke email {{email}}.', { email: digestPreview.recipientEmail || '' })
            : t('Ringkasan berhasil dibuat dan dikirim ke notifikasi akun Anticeil Anda.')
        }
        footer={
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setDigestPreview(null)}
            className="h-8 px-4 text-xs font-semibold cursor-pointer"
          >
            {t('Tutup')}
          </Button>
        }
      >
        {digestPreview && (
          <div className="space-y-2.5 text-xs">
            {digestPreview.summaries.length === 0 ? (
              <div className="py-6 text-center text-muted-foreground">
                {t('Belum ada remaja aktif yang terhubung minggu ini.')}
              </div>
            ) : (
              digestPreview.summaries.map((item) => (
                <div key={item.teen.id} className="p-3 rounded-xl border border-border bg-muted/20 space-y-1.5">
                  <div className="font-bold text-foreground">
                    {item.teen.name} ({formatUsername(item.teen.username)})
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-2xs text-muted-foreground">
                    <span>• {item.totals.newFriendsCount} {t('teman baru')}</span>
                    <span>• {item.totals.activeColoniesCount} {t('colony aktif')}</span>
                    <span>• {item.totals.messagedOrCalledCount} {t('kontak DM/call')}</span>
                    <span>• {item.totals.voiceVideoMinutes} {t('menit voice/video')}</span>
                    <span>• Rp {item.totals.totalSpentIdr.toLocaleString(locale === 'en' ? 'en-US' : 'id-ID')}</span>
                    <span>• {item.totals.sharedReportsCount} {t('laporan dibagikan')}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </MediumDialog>
  );
}
