import { useTranslation } from '@/core/i18n/i18n-context';

export interface CameraPreviewModalProps {
  stream: MediaStream;
  onCancel: () => void;
  onConfirm: () => void;
}

export function CameraPreviewModal({ stream, onCancel, onConfirm }: CameraPreviewModalProps) {
  const { t } = useTranslation();
  return (
    <div className="fixed inset-0 z-50 bg-backdrop backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-card border border-border p-4 space-y-4 shadow-2xl">
        <div className="text-sm font-bold text-foreground">
          {t('Camera Active Preview')}
        </div>
        <div className="aspect-video w-full rounded-xl bg-scrim overflow-hidden border border-border">
          <video
            autoPlay
            playsInline
            muted
            ref={(el) => {
              if (el && el.srcObject !== stream) {
                el.srcObject = stream;
              }
            }}
            className="w-full h-full object-cover -scale-x-100"
          />
        </div>
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold text-muted-foreground hover:text-foreground border border-border cursor-pointer"
          >
            {t('Cancel')}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 rounded-lg text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer"
          >
            {t('Turn On Camera')}
          </button>
        </div>
      </div>
    </div>
  );
}
