import { QrCode, Copy, Check, RefreshCw } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { SmallDialog } from '@/shared/ui/small-dialog';
import { cn } from '@/shared/utils/index';
import { toast } from 'sonner';
import { securityApi } from '@/features/user-settings/data/datasources/security-api';
import { useTranslation } from '@/core/i18n/index';

export interface FamilyQrDialogProps {
  showQrModal: boolean;
  setShowQrModal: (open: boolean) => void;
  qrCodeDataUrl: string | null;
  myInviteCode: string;
  isCopiedCode: boolean;
  setIsCopiedCode: (copied: boolean) => void;
  isRegeneratingCode: boolean;
  setIsRegeneratingCode: (regenerating: boolean) => void;
  applyFamilyResponse: (response: Awaited<ReturnType<typeof securityApi.getFamilyState>>) => void;
}

export function FamilyQrDialog({
  showQrModal,
  setShowQrModal,
  qrCodeDataUrl,
  myInviteCode,
  isCopiedCode,
  setIsCopiedCode,
  isRegeneratingCode,
  setIsRegeneratingCode,
  applyFamilyResponse,
}: FamilyQrDialogProps) {
  const { t } = useTranslation();
  return (
    <>
        {/* ── QR CODE PAIRING DIALOG (SmallDialog) ── */}
        <SmallDialog
          open={showQrModal}
          onOpenChange={setShowQrModal}
          variant="default"
          icon={<QrCode className="w-4 h-4 text-primary shrink-0" />}
          title={t('QR Code Pairing Keluarga')}
          description={t('Pindai atau masukkan kode unik ini untuk mengirim permintaan pairing Family Center.')}
          footer={
            <div className="flex items-center justify-between w-full gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isRegeneratingCode}
                onClick={async () => {
                  setIsRegeneratingCode(true);
                  try {
                    const res = await securityApi.regenerateFamilyInviteCode();
                    applyFamilyResponse(res);
                    toast.success(t('Kode pairing baru berhasil dibuat.'));
                  } catch {
                    toast.error(t('Gagal memperbarui kode pairing.'));
                  } finally {
                    setIsRegeneratingCode(false);
                  }
                }}
                className="h-8 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
              >
                <RefreshCw className={cn('w-3.5 h-3.5', isRegeneratingCode && 'animate-spin')} />
                <span>{t('Buat Ulang')}</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setShowQrModal(false)}
                className="h-8 px-3.5 text-xs font-semibold cursor-pointer"
              >
                {t('Tutup')}
              </Button>
            </div>
          }
        >
          <div className="flex flex-col items-center justify-center py-2 space-y-3 text-center">
            <div className="size-44 bg-qr-bg p-2 rounded-2xl border-2 border-primary/40 shadow-inner flex flex-col items-center justify-center overflow-hidden">
              {qrCodeDataUrl ? (
                <img src={qrCodeDataUrl} alt={t('QR Code Pairing Keluarga')} className="size-full object-contain" />
              ) : (
                <QrCode className="size-24 text-qr-fg/45 stroke-[1.5]" />
              )}
            </div>
            <div className="flex items-center gap-2 text-xs font-mono px-3 py-1.5 rounded-lg bg-muted border border-border">
              <span className="font-bold text-foreground">{myInviteCode || t('Memuat kode...')}</span>
              <button
                type="button"
                disabled={!myInviteCode}
                onClick={() => {
                  navigator.clipboard?.writeText(myInviteCode);
                  setIsCopiedCode(true);
                  toast.success(t('Kode pairing keluarga disalin ke clipboard!'));
                  setTimeout(() => setIsCopiedCode(false), 2000);
                }}
                className="text-primary hover:text-primary/80 transition-colors ml-1 cursor-pointer disabled:opacity-40"
              >
                {isCopiedCode ? <Check className="size-3.5 text-success-text" /> : <Copy className="size-3.5" />}
              </button>
            </div>
          </div>
        </SmallDialog>
    </>
  );
}
