import { Headphones } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';

interface VoiceAudioMicTestProps {
  isMicTesting: boolean;
  isLoopbackEnabled?: boolean;
  toggleLoopback?: () => void;
  micVolumeLevel: number;
  startMicTest: () => void;
  stopMicTest: () => void;
}

export function VoiceAudioMicTest({
  isMicTesting,
  isLoopbackEnabled = false,
  toggleLoopback,
  micVolumeLevel,
  startMicTest,
  stopMicTest,
}: VoiceAudioMicTestProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-2 pt-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          onClick={isMicTesting ? stopMicTest : startMicTest}
          className={cn(
            'px-5 py-2 h-9 text-xs font-bold rounded-md transition-all shrink-0 cursor-pointer shadow-sm',
            isMicTesting
              ? 'bg-destructive-solid hover:bg-destructive-solid/90 text-destructive-foreground'
              : 'bg-primary hover:bg-primary/90 text-primary-foreground',
          )}
        >
          {isMicTesting ? t('Stop Testing') : t('Mic Test')}
        </Button>

        {toggleLoopback && (
          <Button
            type="button"
            variant="outline"
            onClick={toggleLoopback}
            disabled={!isMicTesting}
            className={cn(
              'px-3 py-2 h-9 text-xs font-semibold rounded-md shrink-0 cursor-pointer gap-1.5',
              isLoopbackEnabled && isMicTesting && 'border-primary text-primary bg-primary/10',
            )}
          >
            <Headphones className="w-3.5 h-3.5" />
            <span>
              {isLoopbackEnabled && isMicTesting
                ? t('Stop Monitor')
                : t('Hear Yourself')}
            </span>
          </Button>
        )}

        <div className="flex-1 min-w-[180px] flex items-center gap-[3px] h-7 px-3 py-1 bg-card rounded-lg border border-border/60 overflow-hidden">
          {Array.from({ length: 48 }).map((_, i) => {
            const barThreshold = (i / 48) * 100;
            const isLit = isMicTesting && micVolumeLevel >= barThreshold;
            return (
              <span
                key={i}
                className={cn(
                  'flex-1 h-full rounded-[1px] transition-colors duration-75',
                  isLit
                    ? i > 36
                      ? 'bg-destructive'
                      : i > 24
                        ? 'bg-warning'
                        : 'bg-success'
                    : 'bg-muted/40',
                )}
              />
            );
          })}
        </div>
      </div>
      <p className="text-2xs text-muted-foreground">
        {t('Need help? Check out our')}{' '}
        <a
          href="https://docs.anticeil.com/docs/features/voice"
          target="_blank"
          rel="noopener noreferrer"
          title={t('Open Voice & Video troubleshooting docs')}
          className="text-primary hover:underline cursor-pointer font-medium"
        >
          {t('troubleshooting guide')}
        </a>
        .
      </p>
    </div>
  );
}
