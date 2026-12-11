import type { Dispatch, SetStateAction } from 'react';
import {
  SettingsSelectContent,
  SettingsSelectTrigger,
  SettingsTextarea,
} from '@/shared/ui/settings-ui';
import {
  Select,
  SelectItem,
  SelectValue,
} from '@/shared/ui/select';

interface CommunityOverviewLanguageDescriptionSectionProps {
  primaryLanguage: string;
  setPrimaryLanguage: Dispatch<SetStateAction<string>>;
  serverDescription: string;
  setServerDescription: Dispatch<SetStateAction<string>>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function CommunityOverviewLanguageDescriptionSection({
  primaryLanguage,
  setPrimaryLanguage,
  serverDescription,
  setServerDescription,
  t,
}: CommunityOverviewLanguageDescriptionSectionProps) {
  return (
    <>
      {/* Section 4: Colony Primary Language */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5 max-w-md">
          <h3 className="text-xs font-bold text-foreground">
            {t('Colony Primary Language')}
          </h3>
          <p className="text-2xs text-muted-foreground leading-relaxed">
            {t('This helps Anticeil customize features for you and your members.')}
          </p>
        </div>

        <div className="w-full sm:w-56 shrink-0">
          <Select value={primaryLanguage} onValueChange={setPrimaryLanguage}>
            <SettingsSelectTrigger>
              <SelectValue placeholder={t('English')} />
            </SettingsSelectTrigger>
            <SettingsSelectContent>
              <SelectItem value="English" className="text-xs">
                {t('English')}
              </SelectItem>
              <SelectItem value="Indonesian" className="text-xs">
                {t('Indonesian (Bahasa Indonesia)')}
              </SelectItem>
              <SelectItem value="Japanese" className="text-xs">
                {t('Japanese (日本語)')}
              </SelectItem>
              <SelectItem value="Spanish" className="text-xs">
                {t('Spanish (Español)')}
              </SelectItem>
              <SelectItem value="French" className="text-xs">
                {t('French (Français)')}
              </SelectItem>
            </SettingsSelectContent>
          </Select>
        </div>
      </div>

      <div className="border-t border-border/60" />

      {/* Section 5: Colony Description */}
      <div className="space-y-2">
        <div className="space-y-0.5">
          <h3 className="text-xs font-bold text-foreground">
            {t('Colony Description')}
          </h3>
          <p className="text-2xs text-muted-foreground leading-relaxed">
            {t(
              "Describe your community. This description will be displayed in external embeds of this colony's invite link."
            )}
          </p>
        </div>
        <SettingsTextarea
          value={serverDescription}
          onChange={(e) => setServerDescription(e.target.value)}
          placeholder={t('Tell the world a bit about this colony.')}
          rows={3}
        />
      </div>
    </>
  );
}
