import { Switch } from '@/shared/ui/switch';
import { useTranslation } from '@/core/i18n/index';
import type { AccessibilitySettings } from '@/features/user-settings/data/datasources/user-settings-api';

export interface AccessibilityTextReadabilitySectionProps {
  chatFontSize: number;
  setChatFontSize: (v: number) => void;
  alwaysUnderlineLinks: boolean;
  setAlwaysUnderlineLinks: (v: boolean) => void;
  displayNameStyles: boolean;
  setDisplayNameStyles: (v: boolean) => void;
  persistAccessibility: (partial: Partial<AccessibilitySettings>) => void;
  persistAccessibilityDebounced: (partial: Partial<AccessibilitySettings>) => void;
}

export function AccessibilityTextReadabilitySection({
  chatFontSize,
  setChatFontSize,
  alwaysUnderlineLinks,
  setAlwaysUnderlineLinks,
  displayNameStyles,
  setDisplayNameStyles,
  persistAccessibility,
  persistAccessibilityDebounced,
}: AccessibilityTextReadabilitySectionProps) {
  const { t } = useTranslation();

  return (
    <div id="accessibility-text-readability" className="scroll-mt-[230px] space-y-6 pt-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">{t('Text Readability')}</h2>
      </div>

      {/* Text size in chat slider */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-foreground">{t('Text size in chat')}</span>
          <span className="text-2xs text-success-text font-mono font-bold">{chatFontSize}px</span>
        </div>
        <div className="text-2xs text-muted-foreground">{t('Adjust the size of the chat font.')}</div>
        <div className="pt-2">
          <input
            type="range"
            min="12"
            max="24"
            step="1"
            value={chatFontSize}
            onChange={(e) => {
              const val = Number(e.target.value);
              setChatFontSize(val);
              persistAccessibilityDebounced({ chatFontSize: val });
            }}
            className="w-full h-2 bg-muted/60 rounded-lg appearance-none cursor-pointer accent-primary"
          />
          <div className="flex justify-between text-xss text-muted-foreground font-mono mt-1">
            <span>12px</span>
            <span>14px</span>
            <span>15px</span>
            <span className="text-success-text font-bold">16px</span>
            <span>18px</span>
            <span>20px</span>
            <span>24px</span>
          </div>
        </div>
      </div>

      {/* Always underline links */}
      <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
        <div>
          <div className="text-xs font-bold text-foreground">{t('Always underline links')}</div>
          <div className="text-2xs text-muted-foreground mt-0.5">
            {t('Make links stand out more.')}
          </div>
        </div>
        <Switch
          checked={alwaysUnderlineLinks}
          onCheckedChange={(val) => {
            setAlwaysUnderlineLinks(val);
            persistAccessibility({ alwaysUnderlineLinks: val });
          }}
        />
      </div>

      {/* Display Name Styles */}
      <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
        <div>
          <div className="text-xs font-bold text-foreground">{t('Display Name Styles')}</div>
          <div className="text-2xs text-muted-foreground mt-0.5">
            {t('Enable display name styles — including font, effect, and color — across Anticeil.')}
          </div>
        </div>
        <Switch
          checked={displayNameStyles}
          onCheckedChange={(val) => {
            setDisplayNameStyles(val);
            persistAccessibility({ displayNameStyles: val });
          }}
        />
      </div>
    </div>
  );
}
