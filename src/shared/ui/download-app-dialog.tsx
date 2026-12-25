import { Download, Monitor, Smartphone } from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { cn } from '@/shared/utils/index';

const DESKTOP_DOWNLOAD_URL =
  'https://github.com/mfaizasysyauqi/anticeil-chat/releases/latest/download/Anticeil-Desktop-x64.exe';
const ANDROID_DOWNLOAD_URL = '/downloads/Anticeil-Mobile.apk';

type PlatformId = 'windows' | 'android';

interface PlatformOption {
  id: PlatformId;
  label: string;
  detail: string;
  href: string;
  fileName: string;
  icon: typeof Monitor;
}

const PLATFORMS: PlatformOption[] = [
  {
    id: 'windows',
    label: 'Windows',
    detail: '.exe · Desktop',
    href: DESKTOP_DOWNLOAD_URL,
    fileName: 'Anticeil-Desktop-x64.exe',
    icon: Monitor,
  },
  {
    id: 'android',
    label: 'Android',
    detail: '.apk · Mobile',
    href: ANDROID_DOWNLOAD_URL,
    fileName: 'Anticeil-Mobile.apk',
    icon: Smartphone,
  },
];

function detectPlatform(): PlatformId | 'other' {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'android';
  if (/Windows/i.test(ua)) return 'windows';
  return 'other';
}

export function DownloadAppDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const platform = detectPlatform();
  const options = [...PLATFORMS].sort(
    (a, b) => (a.id === platform ? -1 : 0) - (b.id === platform ? -1 : 0),
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Download className="size-4 text-primary" />
            {t('Unduh Aplikasi')}
          </DialogTitle>
          <DialogDescription>{t('Pilih platform untuk perangkatmu.')}</DialogDescription>
        </DialogHeader>

        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {options.map((option) => {
            const Icon = option.icon;
            const isCurrent = option.id === platform;
            return (
              <a
                key={option.id}
                href={option.href}
                download={option.fileName}
                className={cn(
                  'group flex flex-col items-center gap-2 rounded-xl border p-4 text-center transition-colors',
                  isCurrent
                    ? 'border-primary/50 bg-primary/10 hover:bg-primary/15'
                    : 'border-border/70 bg-card hover:border-primary/40 hover:bg-muted/40',
                )}
              >
                <span
                  className={cn(
                    'flex size-11 items-center justify-center rounded-full ring-1 transition-colors',
                    isCurrent
                      ? 'bg-primary/15 text-primary ring-primary/30'
                      : 'bg-muted text-muted-foreground ring-border group-hover:text-foreground',
                  )}
                >
                  <Icon className="size-5" />
                </span>
                <span className="text-sm font-bold text-foreground">{option.label}</span>
                <span className="text-2xs text-muted-foreground">{option.detail}</span>
              </a>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
