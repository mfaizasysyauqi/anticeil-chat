import type { ChangeEvent, RefObject } from 'react';
import { Check, Copy, Loader2, Upload, CameraOff } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { useTranslation } from '@/core/i18n/index';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import { formatUsername } from '@/shared/utils/index';

interface AddFriendQrShowPanelProps {
  qrDataUrl: string;
  qrCopied: boolean;
  onCopy: () => void;
  currentUser?: { id?: string; name?: string; firstName?: string } | null;
  myHandle: string;
}

export function AddFriendQrShowPanel({
  qrDataUrl,
  qrCopied,
  onCopy,
  currentUser,
  myHandle,
}: AddFriendQrShowPanelProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center justify-center py-4 text-center space-y-3">
      <div className="p-3 rounded-2xl bg-qr-bg border border-border shadow-sm">
        {qrDataUrl ? (
          <img src={qrDataUrl} alt="QR Code Pertemanan" className="w-40 h-40 object-contain" />
        ) : (
          <div className="w-40 h-40 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        )}
      </div>
      <div className="space-y-0.5">
        <p className="text-xs font-bold text-foreground">
          {currentUser?.name || currentUser?.firstName ? (
            <DisplayNameText
              name={currentUser.name || currentUser.firstName || ''}
              userId={currentUser.id}
            />
          ) : (
            t('Akun Saya')
          )}
        </p>
        <p className="text-2xs text-muted-foreground">{formatUsername(myHandle)}</p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onCopy}
        className="h-8 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
      >
        {qrCopied ? <Check className="w-3.5 h-3.5 text-success-text" /> : <Copy className="w-3.5 h-3.5" />}
        <span>{qrCopied ? t('Tersalin') : t('Salin Kode Teman')}</span>
      </Button>
    </div>
  );
}

interface AddFriendQrScanPanelProps {
  scanError: string | null;
  videoRef: RefObject<HTMLVideoElement | null>;
  fileInputRef: RefObject<HTMLInputElement | null>;
  handleScanImageFile: (e: ChangeEvent<HTMLInputElement>) => Promise<void>;
  manualQrInput: string;
  setManualQrInput: (value: string) => void;
  performSearch: (rawTerm: string) => Promise<void>;
}

export function AddFriendQrScanPanel({
  scanError,
  videoRef,
  fileInputRef,
  handleScanImageFile,
  manualQrInput,
  setManualQrInput,
  performSearch,
}: AddFriendQrScanPanelProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center justify-center py-2 space-y-3">
      {!scanError ? (
        <div className="relative w-full max-w-[260px] aspect-square rounded-xl overflow-hidden border border-border bg-scrim">
          <video ref={videoRef} muted playsInline className="w-full h-full object-cover" />
          <div className="absolute inset-6 border-2 border-primary/70 rounded-xl pointer-events-none" />
        </div>
      ) : (
        <div className="w-full p-3 rounded-xl bg-muted/40 border border-border text-center space-y-1.5">
          <CameraOff className="w-6 h-6 mx-auto text-muted-foreground" />
          <p className="text-2xs text-muted-foreground leading-relaxed">{scanError}</p>
        </div>
      )}

      <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleScanImageFile}
          className="hidden"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => fileInputRef.current?.click()}
          className="h-8 px-3 text-xs font-semibold gap-1.5 cursor-pointer shrink-0"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>{t('Unggah Gambar QR')}</span>
        </Button>
        <div className="flex items-center gap-1.5 flex-1 min-w-0">
          <Input
            value={manualQrInput}
            onChange={(e) => setManualQrInput(e.target.value)}
            placeholder={t('Atau tempel kode/tautan QR...')}
            className="h-8 text-xs bg-muted/40 border-border flex-1 min-w-0"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && manualQrInput.trim()) {
                e.preventDefault();
                void performSearch(manualQrInput);
              }
            }}
          />
          <Button
            type="button"
            size="sm"
            disabled={!manualQrInput.trim()}
            onClick={() => void performSearch(manualQrInput)}
            className="h-8 px-3 text-xs font-semibold bg-primary text-primary-foreground cursor-pointer shrink-0"
          >
            {t('Cari')}
          </Button>
        </div>
      </div>
    </div>
  );
}
