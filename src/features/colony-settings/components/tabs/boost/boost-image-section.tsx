import { Gem, Camera, Trash2, ImagePlus } from 'lucide-react';
import { SettingsBadge, SettingsButton } from '@/shared/ui/settings-ui';
import { SmartGifImage } from '@/shared/ui/smart-gif-image';
import { toast } from 'sonner';

interface BoostImageSectionProps {
  title: string;
  description: string;
  recommendedNote: string;
  learnMoreLabel: string;
  learnMoreToast: string;
  isUnlocked: boolean;
  value: string;
  placeholderSize: string;
  previewAlt: string;
  previewDisabledAnimation: boolean;
  onUploadClick: () => void;
  onRemove: () => void;
  onUnlock: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function BoostImageSection({
  title,
  description,
  recommendedNote,
  learnMoreLabel,
  learnMoreToast,
  isUnlocked,
  value,
  placeholderSize,
  previewAlt,
  previewDisabledAnimation,
  onUploadClick,
  onRemove,
  onUnlock,
  t,
}: BoostImageSectionProps) {
  return (
    <div className="flex flex-col lg:flex-row gap-8 items-start justify-between">
      <div className="flex-1 space-y-3 max-w-md">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="text-sm font-bold text-foreground">
            {title}
          </h3>
          <SettingsBadge tone="primary" className="font-extrabold">
            <Gem className="w-3 h-3" />
            {t('LVL 1')}
          </SettingsBadge>
          <SettingsBadge tone="warning" className="font-bold">
            {t('GIF: LVL 2')}
          </SettingsBadge>
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed">
          {description}
        </p>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {recommendedNote}{' '}
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              toast.info(learnMoreToast);
            }}
            className="text-primary hover:underline font-semibold"
          >
            {learnMoreLabel}
          </a>
        </p>

        <div className="pt-2 flex flex-wrap items-center gap-2">
          {isUnlocked ? (
            <>
              <SettingsButton
                variant="primary"
                size="default"
                onClick={onUploadClick}
              >
                <Camera className="w-3.5 h-3.5" />
                {value ? t('Change Background') : t('Upload Background')}
              </SettingsButton>
              {value && (
                <SettingsButton
                  variant="destructive"
                  size="default"
                  onClick={onRemove}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {t('Hapus')}
                </SettingsButton>
              )}
            </>
          ) : (
            <SettingsButton
              variant="primary"
              size="default"
              onClick={onUnlock}
              className="rounded-full px-5"
            >
              <Gem className="w-4 h-4" />
              <span>{t('Unlock with Boosting')}</span>
            </SettingsButton>
          )}
        </div>
      </div>

      {/* 16:9 Preview Card */}
      <div className="w-full sm:w-[320px] shrink-0">
        <div
          onClick={() => {
            if (isUnlocked) {
              onUploadClick();
            } else {
              toast.info(t('Fitur ini membutuhkan Colony Boost Level 1 (GIF: Level 2).'));
            }
          }}
          className="aspect-video rounded-2xl bg-transparent border border-border relative overflow-hidden flex items-center justify-center group cursor-pointer hover:border-primary/60 transition-colors"
        >
          {value ? (
            <SmartGifImage
              src={value}
              alt={previewAlt}
              disabledAnimation={previewDisabledAnimation}
              badgeClassName="absolute bottom-3 left-3"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
            />
          ) : (
            <span className="text-xs text-muted-foreground/60 font-semibold">
              {placeholderSize}
            </span>
          )}
          <div className="absolute top-3 right-3 z-20 p-1.5 rounded-lg border border-border bg-background/80 text-muted-foreground group-hover:text-foreground transition-colors">
            <ImagePlus className="w-4 h-4" />
          </div>
        </div>
      </div>
    </div>
  );
}
