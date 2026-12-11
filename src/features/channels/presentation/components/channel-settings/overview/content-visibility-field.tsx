import {
  SettingsField,
  SettingsChoiceCard,
} from '@/shared/ui/settings-ui';
import { cn } from '@/shared/utils/index';

interface ContentVisibilityFieldProps {
  contentVisibility: 'default' | 'spoiler' | 'nsfw';
  setContentVisibility: (val: 'default' | 'spoiler' | 'nsfw') => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function ContentVisibilityField({
  contentVisibility,
  setContentVisibility,
  t,
}: ContentVisibilityFieldProps) {
  return (
    <SettingsField label={t('Content Visibility')}>
      <div className="space-y-2">
        {(
          [
            {
              value: 'default',
              title: t('Default'),
              desc: t('Channel content is always visible.'),
            },
            {
              value: 'spoiler',
              title: t('Spoiler Channel'),
              desc: t('Mark this channel as containing spoilers, so that plot twists, heavy topics, or other sensitive discussions are hidden until users choose to view.'),
            },
            {
              value: 'nsfw',
              title: t('Age-Restricted Channel'),
              desc: t('Users will need to confirm they are of over the legal age to view in the content in this channel. Age-restricted channels are exempt from the explicit content filter.'),
            },
          ] as const
        ).map((opt) => {
          const isSelected = contentVisibility === opt.value;
          return (
            <SettingsChoiceCard
              key={opt.value}
              selected={isSelected}
              onClick={() => setContentVisibility(opt.value)}
              className="flex items-start gap-3"
            >
              <div className="mt-0.5 flex items-center justify-center shrink-0">
                <div
                  className={cn(
                    'size-4 rounded-full border flex items-center justify-center transition-colors bg-transparent',
                    isSelected ? 'border-primary' : 'border-border',
                  )}
                >
                  {isSelected && <div className="size-2 rounded-full bg-primary" />}
                </div>
              </div>
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-foreground">{opt.title}</div>
                <div className="text-2xs text-muted-foreground leading-snug">{opt.desc}</div>
              </div>
            </SettingsChoiceCard>
          );
        })}
      </div>
    </SettingsField>
  );
}
